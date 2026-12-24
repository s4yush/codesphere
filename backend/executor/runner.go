package executor

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

const (
	VerdictAccepted     = "accepted"
	VerdictWrongAnswer  = "wrong_answer"
	VerdictCompileError = "compile_error"
	VerdictRuntimeError = "runtime_error"
	VerdictTimeLimit    = "time_limit"
	VerdictMemoryLimit  = "memory_limit"

	outputLimit    = 64 * 1024
	errorLimit     = 2000
	tailBytes      = 256
	startupSlackMS = 1500
	compileTimeout = 25 * time.Second
	maxFileBytes   = 64 << 20

	// Runs the program and then reports what its container used, from the kernel's own counters:
	// processor time before and after in microseconds, and the most memory in bytes.
	// Starting the container is not part of it.
	measure = `c=/sys/fs/cgroup; read _ a 2>/dev/null <$c/cpu.stat; "$@"; code=$?
read _ b 2>/dev/null <$c/cpu.stat; read m 2>/dev/null <$c/memory.peak
printf '\n%s %s %s %s\n' "$0" "$a" "$b" "$m" >&2; exit $code`
)

var (
	ErrUnsupported = errors.New("unsupported language")
	ErrUnavailable = errors.New("code runner unavailable")
)

type Options struct {
	TimeLimitMS int
	StopOnFail  bool
}

type Case struct {
	Input    string
	Expected string
	Hidden   bool
}

type CaseResult struct {
	Index     int    `json:"index"`
	Verdict   string `json:"verdict"`
	Hidden    bool   `json:"hidden"`
	Input     string `json:"input,omitempty"`
	Expected  string `json:"expected,omitempty"`
	Actual    string `json:"actual,omitempty"`
	Stderr    string `json:"stderr,omitempty"`
	RuntimeMS int    `json:"runtimeMs"`
	MemoryKB  int    `json:"memoryKb"`
}

type Report struct {
	Verdict   string       `json:"verdict"`
	Passed    int          `json:"passed"`
	Total     int          `json:"total"`
	RuntimeMS int          `json:"runtimeMs"`
	MemoryKB  int          `json:"memoryKb"`
	Error     string       `json:"error,omitempty"`
	Cases     []CaseResult `json:"cases"`
}

type RunResult struct {
	Verdict   string `json:"verdict"`
	Stdout    string `json:"stdout"`
	Stderr    string `json:"stderr"`
	RuntimeMS int    `json:"runtimeMs"`
	MemoryKB  int    `json:"memoryKb"`
}

type Runner struct {
	dir   string
	slots chan struct{}
}

type spec struct {
	image    string
	dir      string
	writable bool
	cmd      []string
	env      []string
	stdin    string
	// marker starts the line in stderr that holds the measurements.
	marker   string
	memoryMB int
	cpus     string
	timeout  time.Duration
}

type result struct {
	stdout   string
	stderr   string
	exit     int
	timedOut bool
	canceled bool
	infra    bool
	// The time and memory of the program itself, or the time of the whole run when they could not be measured.
	runtimeMS int
	memoryKB  int
}

type capBuffer struct {
	buf   bytes.Buffer
	limit int
	// tail is the end of everything written, also of what no longer fits in buf.
	tail []byte
}

func (c *capBuffer) Write(p []byte) (int, error) {
	c.tail = append(c.tail, p[max(0, len(p)-tailBytes):]...)
	c.tail = c.tail[max(0, len(c.tail)-tailBytes):]
	if room := c.limit - c.buf.Len(); room > 0 {
		if len(p) > room {
			c.buf.Write(p[:room])
		} else {
			c.buf.Write(p)
		}
	}
	return len(p), nil
}

func (c *capBuffer) String() string { return c.buf.String() }

func New(dir string, maxConcurrent int) *Runner {
	if maxConcurrent < 1 {
		maxConcurrent = 1
	}
	return &Runner{dir: dir, slots: make(chan struct{}, maxConcurrent)}
}

func (r *Runner) acquire(ctx context.Context) error {
	select {
	case r.slots <- struct{}{}:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

func (r *Runner) release() { <-r.slots }

func (r *Runner) Judge(ctx context.Context, langID, code string, cases []Case, opts Options) (Report, error) {
	lang, ok := Lookup(langID)
	if !ok {
		return Report{}, ErrUnsupported
	}
	if err := r.acquire(ctx); err != nil {
		return Report{}, err
	}
	defer r.release()

	dir, compileErr, err := r.prepare(ctx, lang, code)
	if err != nil {
		return Report{}, err
	}
	defer os.RemoveAll(dir)

	report := Report{Verdict: VerdictAccepted, Total: len(cases), Cases: make([]CaseResult, 0, len(cases))}
	if compileErr != "" {
		report.Verdict = VerdictCompileError
		report.Error = compileErr
		return report, nil
	}

	for i, c := range cases {
		res := r.runOnce(ctx, lang, dir, c.Input, opts.TimeLimitMS)
		if res.infra {
			return Report{}, fmt.Errorf("%w: %s", ErrUnavailable, trim(res.stderr))
		}
		if res.canceled {
			return Report{}, ctx.Err()
		}
		verdict := classify(res, c.Expected)
		cr := CaseResult{Index: i + 1, Verdict: verdict, Hidden: c.Hidden, RuntimeMS: res.runtimeMS, MemoryKB: res.memoryKB}
		if !c.Hidden {
			cr.Input = c.Input
			cr.Expected = c.Expected
			cr.Actual = res.stdout
			cr.Stderr = trim(res.stderr)
		}
		report.Cases = append(report.Cases, cr)
		report.RuntimeMS = max(report.RuntimeMS, cr.RuntimeMS)
		report.MemoryKB = max(report.MemoryKB, cr.MemoryKB)
		if verdict == VerdictAccepted {
			report.Passed++
			continue
		}
		if report.Verdict == VerdictAccepted {
			report.Verdict = verdict
			report.Error = failureMessage(verdict, res)
		}
		if opts.StopOnFail {
			break
		}
	}
	return report, nil
}

func (r *Runner) Run(ctx context.Context, langID, code, stdin string, timeLimitMS int) (RunResult, error) {
	lang, ok := Lookup(langID)
	if !ok {
		return RunResult{}, ErrUnsupported
	}
	if err := r.acquire(ctx); err != nil {
		return RunResult{}, err
	}
	defer r.release()

	dir, compileErr, err := r.prepare(ctx, lang, code)
	if err != nil {
		return RunResult{}, err
	}
	defer os.RemoveAll(dir)

	if compileErr != "" {
		return RunResult{Verdict: VerdictCompileError, Stderr: compileErr}, nil
	}
	res := r.runOnce(ctx, lang, dir, stdin, timeLimitMS)
	if res.infra {
		return RunResult{}, fmt.Errorf("%w: %s", ErrUnavailable, trim(res.stderr))
	}
	if res.canceled {
		return RunResult{}, ctx.Err()
	}
	verdict := VerdictAccepted
	switch {
	case res.timedOut:
		verdict = VerdictTimeLimit
	case res.exit == 137:
		verdict = VerdictMemoryLimit
	case res.exit != 0:
		verdict = VerdictRuntimeError
	}
	return RunResult{Verdict: verdict, Stdout: res.stdout, Stderr: trim(res.stderr), RuntimeMS: res.runtimeMS, MemoryKB: res.memoryKB}, nil
}

func (r *Runner) prepare(ctx context.Context, lang Language, code string) (string, string, error) {
	if err := os.MkdirAll(r.dir, 0o755); err != nil {
		return "", "", err
	}
	dir, err := os.MkdirTemp(r.dir, "run-")
	if err != nil {
		return "", "", err
	}
	fail := func(err error) (string, string, error) {
		_ = os.RemoveAll(dir)
		return "", "", err
	}
	if err := os.Chmod(dir, 0o777); err != nil {
		return fail(err)
	}
	if err := os.WriteFile(filepath.Join(dir, lang.SourceFile), []byte(code), 0o644); err != nil {
		return fail(err)
	}
	if len(lang.Compile) == 0 {
		return dir, "", nil
	}
	// The compiler runs as another user. Without the open umask, folders it creates
	// (a Java package, for example) could not be deleted afterwards.
	res := r.docker(ctx, spec{
		image:    lang.Image,
		dir:      dir,
		writable: true,
		cmd:      append([]string{"sh", "-c", `umask 0; exec "$@"`, "sh"}, lang.Compile...),
		env:      lang.Env,
		memoryMB: 512,
		cpus:     "1",
		timeout:  compileTimeout,
	})
	switch {
	case res.infra:
		return fail(fmt.Errorf("%w: %s", ErrUnavailable, trim(res.stderr)))
	case res.canceled:
		return fail(ctx.Err())
	case res.timedOut:
		return dir, "compilation timed out", nil
	case res.exit != 0:
		msg := trim(strings.TrimSpace(res.stderr + "\n" + res.stdout))
		if msg == "" {
			msg = "compilation failed"
		}
		return dir, msg, nil
	}
	return dir, "", nil
}

func (r *Runner) runOnce(ctx context.Context, lang Language, dir, stdin string, limitMS int) result {
	marker := "cs-" + randomHex(8)
	return r.docker(ctx, spec{
		image:    lang.Image,
		dir:      dir,
		cmd:      append([]string{"sh", "-c", measure, marker}, lang.Run...),
		marker:   marker,
		env:      lang.Env,
		stdin:    stdin,
		memoryMB: lang.MemoryMB,
		cpus:     "0.5",
		timeout:  time.Duration(limitMS+lang.ExtraMS+startupSlackMS) * time.Millisecond,
	})
}

func (r *Runner) docker(ctx context.Context, s spec) result {
	name := "cs-" + randomHex(6)
	mount := s.dir + ":/work"
	if !s.writable {
		mount += ":ro"
	}
	mem := fmt.Sprintf("%dm", s.memoryMB)
	// Compiling needs more scratch space: a cold Go build alone fills over 60 MB.
	tmp := "64m"
	if s.writable {
		tmp = "256m"
	}
	args := []string{
		"run", "--rm", "-i", "--name", name,
		"--network", "none",
		// Docker would otherwise save everything a program prints to the server's disk.
		"--log-driver", "none",
		"--ulimit", fmt.Sprintf("fsize=%d", maxFileBytes),
		"--memory", mem, "--memory-swap", mem,
		"--cpus", s.cpus,
		"--pids-limit", "128",
		"--user", "65534:65534",
		"--cap-drop", "ALL",
		"--security-opt", "no-new-privileges",
		"--read-only",
		"--tmpfs", "/tmp:rw,exec,size=" + tmp,
		"-v", mount,
		"-w", "/work",
	}
	for _, e := range s.env {
		args = append(args, "-e", e)
	}
	args = append(args, s.image)
	args = append(args, s.cmd...)

	cctx, cancel := context.WithTimeout(ctx, s.timeout)
	defer cancel()
	cmd := exec.CommandContext(cctx, "docker", args...)
	cmd.WaitDelay = 2 * time.Second
	cmd.Stdin = strings.NewReader(s.stdin)
	stdout := &capBuffer{limit: outputLimit}
	stderr := &capBuffer{limit: outputLimit}
	cmd.Stdout = stdout
	cmd.Stderr = stderr

	started := time.Now()
	err := cmd.Run()
	res := result{stdout: stdout.String(), stderr: stderr.String(), runtimeMS: int(time.Since(started).Milliseconds())}
	if s.marker != "" {
		res.readUsage(s.marker, string(stderr.tail))
	}

	if cctx.Err() != nil {
		_ = exec.Command("docker", "rm", "-f", name).Run()
		res.timedOut = errors.Is(cctx.Err(), context.DeadlineExceeded) && ctx.Err() == nil
		res.canceled = ctx.Err() != nil
		return res
	}
	if err != nil {
		var exitErr *exec.ExitError
		if errors.As(err, &exitErr) {
			res.exit = exitErr.ExitCode()
			res.infra = res.exit == 125
		} else {
			res.exit = -1
			res.infra = true
			res.stderr = err.Error()
		}
	}
	return res
}

// readUsage takes the measurements from the end of stderr and removes them from what the user sees.
func (res *result) readUsage(marker, tail string) {
	if at := strings.LastIndex(res.stderr, "\n"+marker); at >= 0 {
		res.stderr = res.stderr[:at]
	}
	at := strings.LastIndex(tail, marker+" ")
	if at < 0 {
		return
	}
	var used [3]int
	fields := strings.Fields(tail[at+len(marker):])
	if len(fields) != len(used) {
		return
	}
	for i, field := range fields {
		n, err := strconv.Atoi(field)
		if err != nil || n < 0 {
			return
		}
		used[i] = n
	}
	res.runtimeMS = (max(0, used[1]-used[0]) + 999) / 1000
	res.memoryKB = used[2] / 1024
}

func classify(res result, expected string) string {
	switch {
	case res.timedOut:
		return VerdictTimeLimit
	case res.exit == 137:
		return VerdictMemoryLimit
	case res.exit != 0:
		return VerdictRuntimeError
	case normalize(res.stdout) != normalize(expected):
		return VerdictWrongAnswer
	}
	return VerdictAccepted
}

func failureMessage(verdict string, res result) string {
	switch verdict {
	case VerdictTimeLimit:
		return "Time limit exceeded"
	case VerdictMemoryLimit:
		return "Memory limit exceeded"
	case VerdictRuntimeError:
		return trim(res.stderr)
	}
	return ""
}

func normalize(s string) string {
	s = strings.ReplaceAll(s, "\r\n", "\n")
	lines := strings.Split(s, "\n")
	for i := range lines {
		lines[i] = strings.TrimRight(lines[i], " \t")
	}
	return strings.TrimRight(strings.Join(lines, "\n"), "\n")
}

func trim(s string) string {
	// Postgres rejects NUL bytes and invalid UTF-8, so drop both here.
	s = strings.TrimSpace(strings.ReplaceAll(s, "\x00", ""))
	if len(s) > errorLimit {
		s = s[:errorLimit]
	}
	return strings.ToValidUTF8(s, "")
}

func randomHex(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
