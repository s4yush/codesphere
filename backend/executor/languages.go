package executor

import "sort"

type Language struct {
	ID         string
	Name       string
	Image      string
	SourceFile string
	Compile    []string
	Run        []string
	MemoryMB   int
	ExtraMS    int
	Env        []string
}

type LanguageInfo struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

var languages = map[string]Language{
	"c": {
		ID:         "c",
		Name:       "C",
		Image:      "codesphere-sandbox-c",
		SourceFile: "main.c",
		Compile:    []string{"gcc", "-O2", "-std=c17", "-o", "main", "main.c", "-lm"},
		Run:        []string{"./main"},
		MemoryMB:   256,
	},
	"cpp": {
		ID:         "cpp",
		Name:       "C++",
		Image:      "codesphere-sandbox-cpp",
		SourceFile: "main.cpp",
		Compile:    []string{"g++", "-O2", "-std=c++17", "-o", "main", "main.cpp"},
		Run:        []string{"./main"},
		MemoryMB:   256,
	},
	"java": {
		ID:         "java",
		Name:       "Java",
		Image:      "codesphere-sandbox-java",
		SourceFile: "Main.java",
		Compile:    []string{"javac", "-d", ".", "Main.java"},
		Run:        []string{"java", "-Xmx256m", "-Xss16m", "-XX:+UseSerialGC", "Main"},
		MemoryMB:   512,
		ExtraMS:    700,
	},
	"javascript": {
		ID:         "javascript",
		Name:       "JavaScript",
		Image:      "codesphere-sandbox-javascript",
		SourceFile: "main.js",
		Run:        []string{"node", "--max-old-space-size=192", "main.js"},
		MemoryMB:   256,
		ExtraMS:    200,
	},
	"go": {
		ID:         "go",
		Name:       "Go",
		Image:      "codesphere-sandbox-go",
		SourceFile: "main.go",
		Compile:    []string{"go", "build", "-o", "main", "main.go"},
		Run:        []string{"./main"},
		MemoryMB:   256,
		Env:        []string{"HOME=/tmp", "GOCACHE=/tmp/gocache", "GOPATH=/tmp/gopath", "CGO_ENABLED=0", "GO111MODULE=off"},
	},
	"rust": {
		ID:         "rust",
		Name:       "Rust",
		Image:      "codesphere-sandbox-rust",
		SourceFile: "main.rs",
		Compile:    []string{"rustc", "-O", "-o", "main", "main.rs"},
		Run:        []string{"./main"},
		MemoryMB:   256,
		Env:        []string{"HOME=/tmp"},
	},
	"python": {
		ID:         "python",
		Name:       "Python",
		Image:      "codesphere-sandbox-python",
		SourceFile: "main.py",
		Run:        []string{"python3", "main.py"},
		MemoryMB:   256,
	},
}

func Lookup(id string) (Language, bool) {
	l, ok := languages[id]
	return l, ok
}

func List() []LanguageInfo {
	out := make([]LanguageInfo, 0, len(languages))
	for _, l := range languages {
		out = append(out, LanguageInfo{ID: l.ID, Name: l.Name})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}
