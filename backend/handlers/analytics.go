package handlers

import (
	"net/http"

	"codesphere/utils"
)

var trackedPaths = map[string]bool{
	"/": true, "/login": true, "/register": true, "/privacy": true, "/terms": true,
	"/dashboard": true, "/problems": true, "/problems/:slug": true,
	"/leaderboard": true, "/analytics": true, "/settings": true,
	"/discuss": true, "/discuss/:id": true, "/roadmap": true, "/mock": true, "/mock/:id": true,
}

type pageViewRequest struct {
	Path string `json:"path"`
}

type pathViews struct {
	Path  string `json:"path"`
	Views int64  `json:"views"`
}

type dayViews struct {
	Day   string `json:"day"`
	Views int64  `json:"views"`
}

func (h *Handler) PageView(w http.ResponseWriter, r *http.Request) {
	var in pageViewRequest
	if !utils.Decode(w, r, &in) {
		return
	}
	if !trackedPaths[in.Path] {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	_, err := h.DB.Exec(r.Context(),
		`INSERT INTO page_views (day, path, views) VALUES (CURRENT_DATE, $1, 1)
		 ON CONFLICT (day, path) DO UPDATE SET views = page_views.views + 1`, in.Path)
	if err != nil {
		serverError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) AdminTraffic(w http.ResponseWriter, r *http.Request) {
	paths := []pathViews{}
	rows, err := h.DB.Query(r.Context(),
		`SELECT path, sum(views) FROM page_views WHERE day >= CURRENT_DATE - 29 GROUP BY path ORDER BY 2 DESC, path`)
	if err != nil {
		serverError(w, err)
		return
	}
	for rows.Next() {
		var p pathViews
		if err := rows.Scan(&p.Path, &p.Views); err != nil {
			rows.Close()
			serverError(w, err)
			return
		}
		paths = append(paths, p)
	}
	rows.Close()

	days := []dayViews{}
	dayRows, err := h.DB.Query(r.Context(),
		`SELECT to_char(day, 'YYYY-MM-DD'), sum(views) FROM page_views WHERE day >= CURRENT_DATE - 29 GROUP BY day ORDER BY day`)
	if err != nil {
		serverError(w, err)
		return
	}
	for dayRows.Next() {
		var d dayViews
		if err := dayRows.Scan(&d.Day, &d.Views); err != nil {
			dayRows.Close()
			serverError(w, err)
			return
		}
		days = append(days, d)
	}
	dayRows.Close()
	utils.JSON(w, http.StatusOK, map[string]any{"paths": paths, "days": days})
}
