export const TEMPLATES = {
  c: `#include <stdio.h>

int main(void) {
    return 0;
}
`,
  cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    return 0;
}
`,
  java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
    }
}
`,
  javascript: `const lines = require('fs').readFileSync(0, 'utf8').split('\\n');
`,
  go: `package main

import (
	"bufio"
	"fmt"
	"os"
)

func main() {
	reader := bufio.NewReader(os.Stdin)
	writer := bufio.NewWriter(os.Stdout)
	defer writer.Flush()
	_ = reader
	fmt.Fprint(writer, "")
}
`,
  rust: `use std::io::{self, Read};

fn main() {
    let mut input = String::new();
    io::stdin().read_to_string(&mut input).unwrap();
}
`,
  python: `import sys

def main():
    data = sys.stdin.read().split()

main()
`
};

export const MONACO_LANGUAGE = { c: 'c', cpp: 'cpp', java: 'java', python: 'python', javascript: 'javascript', go: 'go', rust: 'rust' };

export const loadEditorPrefs = () => {
  try {
    return { fontSize: 14, theme: 'vs-dark', ...JSON.parse(localStorage.getItem('cs_editor') || '{}') };
  } catch {
    return { fontSize: 14, theme: 'vs-dark' };
  }
};
export const saveEditorPrefs = (prefs) => localStorage.setItem('cs_editor', JSON.stringify(prefs));

const codeKey = (slug, language) => `cs_code:${slug}:${language}`;

export const loadCode = (slug, language) => localStorage.getItem(codeKey(slug, language)) ?? TEMPLATES[language] ?? '';
export const saveCode = (slug, language, code) => localStorage.setItem(codeKey(slug, language), code);
export const loadLanguage = () => localStorage.getItem('cs_language') || 'python';
export const saveLanguage = (language) => localStorage.setItem('cs_language', language);
