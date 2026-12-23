package handlers

import (
	"net/http"

	"codesphere/middleware"
	"codesphere/models"
	"codesphere/utils"
)

// roadmapSteps goes from the first lines of code to the hard topics. A question belongs to the
// last step that one of its tags matches, because by then everything it needs has been covered.
var roadmapSteps = []models.RoadmapStep{
	{Key: "basics", Title: "Programming basics", Summary: "Read input, print output, use conditions and loops.", Tags: []string{"basics", "math", "simulation", "loops", "conditions"}},
	{Key: "arrays", Title: "Arrays and hashing", Summary: "Walk through lists, count things and look values up fast.", Tags: []string{"array", "hash-map", "hash-set", "counting", "prefix-sum", "matrix"}},
	{Key: "strings", Title: "Strings", Summary: "Build, compare and take apart text.", Tags: []string{"string", "palindrome", "parsing"}},
	{Key: "sorting", Title: "Sorting", Summary: "Put data in order first, then the answer is often one pass away.", Tags: []string{"sorting", "intervals"}},
	{Key: "two-pointers", Title: "Two pointers and sliding window", Summary: "Move two positions through the data instead of trying every pair.", Tags: []string{"two-pointers", "sliding-window"}},
	{Key: "binary-search", Title: "Binary search", Summary: "Halve the search space on every step.", Tags: []string{"binary-search"}},
	{Key: "stack", Title: "Stacks and queues", Summary: "Remember what is still open and what comes next.", Tags: []string{"stack", "queue", "monotonic-stack", "linked-list"}},
	{Key: "recursion", Title: "Recursion and backtracking", Summary: "Solve a smaller copy of the problem, and undo choices that fail.", Tags: []string{"recursion", "backtracking", "divide-and-conquer"}},
	{Key: "trees", Title: "Trees and heaps", Summary: "Work with parents, children and the smallest item so far.", Tags: []string{"tree", "binary-tree", "bst", "heap", "trie"}},
	{Key: "graphs", Title: "Graphs", Summary: "Explore grids and networks with breadth-first and depth-first search.", Tags: []string{"graph", "bfs", "dfs", "union-find", "shortest-path", "topological-sort"}},
	{Key: "greedy", Title: "Greedy", Summary: "Take the best step now, and know when that is safe.", Tags: []string{"greedy"}},
	{Key: "dp", Title: "Dynamic programming", Summary: "Save the answers to small problems to build the big one.", Tags: []string{"dynamic-programming", "dp", "knapsack"}},
	{Key: "advanced", Title: "Bits and number theory", Summary: "Primes, divisors, remainders and single bits.", Tags: []string{"bit-manipulation", "number-theory", "primes", "gcd"}},
}

var roadmapStepOf = func() map[string]int {
	out := map[string]int{}
	for i, step := range roadmapSteps {
		for _, tag := range step.Tags {
			out[tag] = i
		}
	}
	return out
}()

// roadmapStep returns the step a question belongs to, or -1 when none of its tags is on the roadmap.
func roadmapStep(tags []string) int {
	last := -1
	for _, tag := range tags {
		if i, ok := roadmapStepOf[tag]; ok && i > last {
			last = i
		}
	}
	return last
}

func (h *Handler) Roadmap(w http.ResponseWriter, r *http.Request) {
	id, _ := middleware.IdentityFrom(r.Context())
	rows, err := h.DB.Query(r.Context(),
		`SELECT p.slug, p.title, p.difficulty, p.tags,
		   EXISTS (SELECT 1 FROM submissions s WHERE s.problem_id = p.id AND s.user_id = $1 AND s.verdict = 'accepted')
		 FROM problems p WHERE p.published
		 ORDER BY array_position(ARRAY['easy', 'medium', 'hard']::text[], p.difficulty::text), p.id`, id.ID)
	if err != nil {
		serverError(w, err)
		return
	}
	defer rows.Close()
	out := models.Roadmap{Steps: make([]models.RoadmapStep, len(roadmapSteps))}
	for i, step := range roadmapSteps {
		step.Problems = []models.RoadmapProblem{}
		out.Steps[i] = step
	}
	for rows.Next() {
		var p models.RoadmapProblem
		var tags []string
		if err := rows.Scan(&p.Slug, &p.Title, &p.Difficulty, &tags, &p.Solved); err != nil {
			serverError(w, err)
			return
		}
		i := roadmapStep(tags)
		if i < 0 {
			continue
		}
		step := &out.Steps[i]
		step.Problems = append(step.Problems, p)
		step.Total++
		out.Total++
		if p.Solved {
			step.Solved++
			out.Solved++
		}
	}
	if err := rows.Err(); err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, out)
}
