package utils

import (
	"regexp"
	"strings"
)

// Slurs and obscene insults in English and Hindi. Whole words only, so harmless words that contain one still pass.
var offensive = regexp.MustCompile(`(?i)(^|[^\pL\pN_])(` + strings.Join([]string{
	`fuck(er|ers|ing|ed|s)?`, `motherfucker(s)?`, `cunt(s)?`, `whore(s)?`, `slut(s)?`, `bitch(es)?`, `asshole(s)?`,
	`nigg(er|ers|a|as)`, `fag(got|gots|s)?`, `retard(s|ed)?`, `porn`, `rapist(s)?`,
	`madarchod`, `maderchod`, `bhenchod`, `behenchod`, `bhosdi(ke|wale)?`, `chutiya`, `chutiye`, `gandu`, `randi`, `lavde`, `lodu`,
}, "|") + `)($|[^\pL\pN_])`)

// Offensive tells whether a text has a word that nobody should have to read here.
func Offensive(text string) bool { return offensive.MatchString(text) }
