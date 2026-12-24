package handlers

import (
	"bytes"
	"errors"
	"image"
	"image/jpeg"
	_ "image/png"
	"net/http"

	"codesphere/middleware"
	"codesphere/utils"

	"github.com/jackc/pgx/v5"
)

const (
	avatarBody    = 400 << 10
	avatarMinSide = 64
	avatarMaxSide = 512
)

type avatarRequest struct {
	Image []byte `json:"image"`
}

// cleanAvatar draws the picture again, so nothing but the picture is kept: no location, no hidden files.
func cleanAvatar(raw []byte) ([]byte, string) {
	size, _, err := image.DecodeConfig(bytes.NewReader(raw))
	if err != nil {
		return nil, "the photo must be a JPG or PNG picture"
	}
	if size.Width != size.Height || size.Width < avatarMinSide || size.Width > avatarMaxSide {
		return nil, "the photo must be square, with sides of 64 to 512 pixels"
	}
	picture, _, err := image.Decode(bytes.NewReader(raw))
	if err != nil {
		return nil, "the photo must be a JPG or PNG picture"
	}
	var out bytes.Buffer
	if err := jpeg.Encode(&out, picture, &jpeg.Options{Quality: 85}); err != nil {
		return nil, "this photo cannot be used"
	}
	return out.Bytes(), ""
}

func (h *Handler) SaveAvatar(w http.ResponseWriter, r *http.Request) {
	var in avatarRequest
	if !utils.DecodeLimit(w, r, &in, avatarBody) {
		return
	}
	picture, message := cleanAvatar(in.Image)
	if message != "" {
		utils.Error(w, http.StatusBadRequest, message)
		return
	}
	h.setAvatar(w, r, randomToken()[:32], picture)
}

func (h *Handler) RemoveAvatar(w http.ResponseWriter, r *http.Request) {
	h.setAvatar(w, r, "", nil)
}

func (h *Handler) setAvatar(w http.ResponseWriter, r *http.Request, name string, picture []byte) {
	id, _ := middleware.IdentityFrom(r.Context())
	u, err := scanUser(h.DB.QueryRow(r.Context(),
		`UPDATE users SET avatar = $2, avatar_image = $3 WHERE id = $1 RETURNING `+userColumns, id.ID, name, picture))
	if err != nil {
		serverError(w, err)
		return
	}
	utils.JSON(w, http.StatusOK, u)
}

func (h *Handler) Avatar(w http.ResponseWriter, r *http.Request) {
	var picture []byte
	err := h.DB.QueryRow(r.Context(),
		`SELECT avatar_image FROM users WHERE avatar = $1 AND avatar <> '' AND NOT is_blocked`, r.PathValue("name")).Scan(&picture)
	if errors.Is(err, pgx.ErrNoRows) {
		utils.Error(w, http.StatusNotFound, "photo not found")
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}
	w.Header().Set("Content-Type", "image/jpeg")
	w.Header().Set("Cache-Control", "private, max-age=604800, immutable")
	// The pages may be on another address than the API.
	w.Header().Set("Cross-Origin-Resource-Policy", "cross-origin")
	_, _ = w.Write(picture)
}
