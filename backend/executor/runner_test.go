package executor

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
	"unicode/utf8"
)

func TestNormalize(t *testing.T) {
	cases := []struct{ in, want string }{
		{"a  \r\nb\n\n", "a\nb"},
		{"x", "x"},
		{"", ""},
		{"1 2 \n3\t\n", "1 2\n3"},
	}
	for _, c := range cases {
		if got := normalize(c.in); got != c.want {
			t.Errorf("normalize(%q) = %q, want %q", c.in, got, c.want)
		}
	}
}

func TestTrimIsStorable(t *testing.T) {
	if got := trim("a\x00b\xff"); got != "ab" {
		t.Errorf("trim = %q", got)
	}
	if got := trim("a" + strings.Repeat("é", errorLimit)); !utf8.ValidString(got) {
		t.Error("trim must not cut a character in half")
	}
}

func TestClassify(t *testing.T) {
	cases := []struct {
		name     string
		res      result
		expected string
		want     string
	}{
		{"accepted", result{stdout: "1\n"}, "1", VerdictAccepted},
		{"trailing spaces ignored", result{stdout: "1  \n\n"}, "1\n", VerdictAccepted},
		{"wrong answer", result{stdout: "2\n"}, "1\n", VerdictWrongAnswer},
		{"time limit", result{timedOut: true}, "1", VerdictTimeLimit},
		{"memory limit", result{exit: 137}, "1", VerdictMemoryLimit},
		{"runtime error", result{exit: 1, stdout: "1"}, "1", VerdictRuntimeError},
	}
	for _, c := range cases {
		if got := classify(c.res, c.expected); got != c.want {
			t.Errorf("%s: classify = %s, want %s", c.name, got, c.want)
		}
	}
}

func TestLookup(t *testing.T) {
	for _, id := range []string{"c", "cpp", "java", "python", "javascript", "go", "rust"} {
		if _, ok := Lookup(id); !ok {
			t.Errorf("language %s is missing", id)
		}
	}
	if _, ok := Lookup("brainfuck"); ok {
		t.Error("unexpected language")
	}
	if len(List()) != 7 {
		t.Errorf("expected 7 languages, got %d", len(List()))
	}
}

// A stand-in docker command echoes its arguments, so the limits can be checked without Docker.
func TestSandboxLimits(t *testing.T) {
	bin := t.TempDir()
	if err := os.WriteFile(filepath.Join(bin, "docker"), []byte("#!/bin/sh\necho \"$@\"\n"), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PATH", bin+string(os.PathListSeparator)+os.Getenv("PATH"))
	res := New(t.TempDir(), 1).docker(context.Background(), spec{
		image: "img", dir: "/runs/x", cmd: []string{"./main"}, memoryMB: 256, cpus: "0.5", timeout: 5 * time.Second,
	})
	for _, want := range []string{
		"--network none", "--log-driver none", "--ulimit fsize=67108864", "--memory 256m", "--memory-swap 256m",
		"--pids-limit 128", "--user 65534:65534", "--cap-drop ALL", "--read-only", "-v /runs/x:/work:ro", "img ./main",
	} {
		if !strings.Contains(res.stdout, want) {
			t.Errorf("docker arguments lack %q: %s", want, res.stdout)
		}
	}
}

// The stand-in docker command runs the compile step for real, leaving out the container options.
func TestCompileLeavesNothingBehind(t *testing.T) {
	bin := t.TempDir()
	script := `#!/bin/sh
while [ "$1" != "-v" ]; do shift; done
cd "${2%%:*}" || exit 1
while [ "$1" != "img" ]; do shift; done
shift
exec "$@"
`
	if err := os.WriteFile(filepath.Join(bin, "docker"), []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PATH", bin+string(os.PathListSeparator)+os.Getenv("PATH"))
	runs := t.TempDir()
	lang := Language{Image: "img", SourceFile: "Main.java", Compile: []string{"mkdir", "-p", "a/b c"}}
	dir, msg, err := New(runs, 1).prepare(context.Background(), lang, "code")
	if err != nil || msg != "" {
		t.Fatalf("prepare: %v %q", err, msg)
	}
	info, err := os.Stat(filepath.Join(dir, "a", "b c"))
	if err != nil {
		t.Fatal(err)
	}
	if info.Mode().Perm() != 0o777 {
		t.Errorf("folder made by the compiler has mode %o, the backend could not empty it", info.Mode().Perm())
	}
}

func TestReadUsage(t *testing.T) {
	good := result{stderr: "oops\n\ncs-1 2000 45500 9437184\n", runtimeMS: 700}
	good.readUsage("cs-1", good.stderr)
	if good.stderr != "oops\n" || good.runtimeMS != 44 || good.memoryKB != 9216 {
		t.Errorf("measured: %+v", good)
	}
	// Without the kernel's counters only the time of the whole run is known.
	for _, tail := range []string{"", "\ncs-1   \n", "\ncs-1 1 2\n", "\ncs-1 1 2 x\n", "\ncs-2 1 2 3\n"} {
		res := result{stderr: tail, runtimeMS: 700}
		res.readUsage("cs-1", tail)
		if res.runtimeMS != 700 || res.memoryKB != 0 || strings.Contains(res.stderr, "cs-1") {
			t.Errorf("%q: %+v", tail, res)
		}
	}
}

// The stand-in docker command runs the program for real, with the measuring around it.
func TestMeasuringChangesNothing(t *testing.T) {
	bin := t.TempDir()
	script := `#!/bin/sh
while [ "$1" != "img" ]; do shift; done
shift
exec "$@"
`
	if err := os.WriteFile(filepath.Join(bin, "docker"), []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PATH", bin+string(os.PathListSeparator)+os.Getenv("PATH"))
	run := func(program string) result {
		lang := Language{Image: "img", Run: []string{"sh", "-c", program}}
		return New(t.TempDir(), 1).runOnce(context.Background(), lang, "/", "in put", 5000)
	}
	res := run(`cat; echo "a problem" >&2; exit 3`)
	if res.stdout != "in put" || strings.TrimSpace(res.stderr) != "a problem" || res.exit != 3 {
		t.Errorf("program: %+v", res)
	}
	if res := run(`head -c 100000 /dev/zero | tr '\0' x >&2`); strings.Contains(res.stderr, "cs-") || res.exit != 0 {
		t.Errorf("long errors: exit %d, %d characters", res.exit, len(res.stderr))
	}
}
