// ALÓ! · pkg/instameow/alo_publicar.go (lo copia scripts/parchar_puentes.py dentro de mautrix-meta al armar los puentes)
// Publicar una historia (0.9.1): tu «Mi estado» de Aló! sale en Instagram como si la subieras desde el celu.
// Son dos pasos, los mismos que hace la app: subir la foto y después decirle a Instagram «esta foto es una historia». Solo se da por
// publicada cuando Instagram contesta con el número de la historia: nunca «parece que sí».

package instameow

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"

	"go.mau.fi/mautrix-meta/pkg/messagix/types"
	"go.mau.fi/mautrix-meta/pkg/messagix/useragent"
)

type aloHistoriaNueva struct {
	nativeUserIDs
	UploadID        string           `json:"upload_id"`
	ConfigureMode   string           `json:"configure_mode"` // 1 = historia (2 = foto que se ve una vez en un chat)
	SourceType      string           `json:"source_type"`
	CreationSurface string           `json:"creation_surface"`
	CaptureType     string           `json:"capture_type"`
	MediaFolder     string           `json:"media_folder"`
	OriginalType    string           `json:"original_media_type"`
	OriginalSound   string           `json:"has_original_sound"`
	TimezoneOffset  string           `json:"timezone_offset"`
	ClientSharedAt  string           `json:"client_shared_at"`
	ClientTimestamp string           `json:"client_timestamp"`
	CompositionID   string           `json:"composition_id"`
	CameraSessionID string           `json:"camera_session_id"`
	Capacidades     string           `json:"supported_capabilities_new"`
	Device          nativeDeviceInfo `json:"device"`
	DeviceID        string           `json:"device_id"`
	Edits           aloEdicion       `json:"edits"`
	Extra           ravenExtra       `json:"extra"`
}

type aloEdicion struct {
	Medida []float64 `json:"crop_original_size"`
	Filtro int       `json:"filter_type"`
	Fuerza float64   `json:"filter_strength"`
}

/* PublicarHistoria sube un JPEG (idealmente de 1080×1920) y devuelve el ID de la historia */
func (c *Client) AloPublicarHistoria(ctx context.Context, foto []byte, ancho, alto int) (string, error) {
	subida := strconv.FormatInt(time.Now().UnixMilli(), 10)
	nativa := c.HasNativeSession()
	if err := c.aloSubirFoto(ctx, subida, foto, ancho, alto, nativa); err != nil {
		return "", fmt.Errorf("no se pudo subir la foto: %w", aloEnChileno(err, nil))
	}
	var err error
	for intento := 0; intento < 4; intento++ {
		if intento > 0 { // Instagram a veces todavía está procesando la foto
			select {
			case <-ctx.Done():
				return "", ctx.Err()
			case <-time.After(2 * time.Second):
			}
		}
		var id string
		var cuerpo []byte
		id, cuerpo, err = c.aloConfigurar(ctx, subida, ancho, alto, nativa)
		if err == nil {
			return id, nil
		}
		err = aloEnChileno(err, cuerpo)
		if !errors.Is(err, errAloEspera) {
			break
		}
	}
	return "", err
}

func (c *Client) aloSubirFoto(ctx context.Context, subida string, foto []byte, ancho, alto int, nativa bool) error {
	var h http.Header
	var nombre string
	params := map[string]any{"upload_id": subida, "media_type": "1"}
	if nativa {
		nombre = subida + "_0_" + strconv.FormatInt(1000000000+time.Now().UnixNano()%8999999999, 10)
		h = c.nativeAPIHeaders("rupload_igphoto/")
		h.Set("x-fb-friendly-name", "undefined:media-upload")
		h.Set("x-fb-photo-waterfall-id", uuid.NewString())
		params["retry_context"] = `{"num_step_auto_retry":0,"num_reupload":0,"num_step_manual_retry":0}`
		params["image_compression"] = `{"lib_name":"moz","lib_version":"3.1.m","quality":"80"}`
		params["xsharing_user_ids"] = "[]"
	} else {
		nombre = "fb_uploader_" + subida
		h = c.aloCabecerasWeb()
		params["media_type"] = 1
		params["upload_media_width"], params["upload_media_height"] = ancho, alto
	}
	p, _ := json.Marshal(params)
	h.Set("x-instagram-rupload-params", string(p))
	h.Set("x-entity-name", nombre)
	h.Set("x-entity-type", "image/jpeg")
	h.Set("x-entity-length", strconv.Itoa(len(foto)))
	h.Set("offset", "0")
	h.Set("content-type", "application/octet-stream")
	_, cuerpo, err := c.http.MakeRequest(ctx, aloSubidas+nombre, http.MethodPost, h, foto, types.NONE)
	if err != nil {
		c.checkResponseError(err)
		return aloEnChileno(err, cuerpo)
	}
	var r struct {
		Status string `json:"status"`
	}
	if json.Unmarshal(cuerpo, &r) != nil || r.Status != "ok" {
		return fmt.Errorf("Instagram no aceptó la foto (%s)", aloCorto(cuerpo))
	}
	return nil
}

func (c *Client) aloConfigurar(ctx context.Context, subida string, ancho, alto int, nativa bool) (string, []byte, error) {
	var cuerpo []byte
	var err error
	if nativa {
		ses := c.GetInstagramNativeSession()
		if ses == nil {
			return "", nil, ErrNativeSessionMissing
		}
		ahora := time.Now()
		_, zona := ahora.Zone()
		cuerpo, err = c.makeNativeSignedRequest(ctx, "media/configure_to_story/", &aloHistoriaNueva{
			nativeUserIDs: newNativeUserIDs(ses), UploadID: subida, ConfigureMode: "1", SourceType: "4", CreationSurface: "camera", CaptureType: "normal",
			MediaFolder: "Camera", OriginalType: "photo", OriginalSound: "1", TimezoneOffset: strconv.Itoa(zona),
			ClientSharedAt: strconv.FormatInt(ahora.Unix()-5, 10), ClientTimestamp: strconv.FormatInt(ahora.Unix(), 10),
			CompositionID: uuid.NewString(), CameraSessionID: uuid.NewString(), Capacidades: aloCapacidades,
			Device: nativeDeviceInfo{AndroidRelease: useragent.IGAndroidOSVersion, AndroidVersion: useragent.IGAndroidSDKVersion, Manufacturer: useragent.IGAndroidManufacturer, Model: useragent.IGAndroidModel},
			DeviceID: ses.Device.AndroidDeviceID, Edits: aloEdicion{Medida: []float64{float64(ancho), float64(alto)}, Fuerza: 1},
			Extra: ravenExtra{SourceWidth: ancho, SourceHeight: alto},
		})
	} else {
		h := c.aloCabecerasWeb()
		h.Set("content-type", "application/x-www-form-urlencoded")
		h.Set("sec-fetch-site", "same-origin")
		f := url.Values{"upload_id": {subida}, "caption": {""}, "source_type": {"library"}, "configure_mode": {"1"}}
		/* 0.9.5: «web/create/configure_to_story» ya no existe (da 404 hasta sin cuenta); esta sí, pero con una sesión web Instagram casi
		   nunca deja. Si no quiere, se dice la verdad: hay que renovar la conexión, y queda con la sesión de la app */
		_, cuerpo, err = c.http.MakeRequest(ctx, c.GetEndpoint("base_url")+"/api/v1/media/configure_to_story/", http.MethodPost, h, []byte(f.Encode()), types.FORM)
		if err != nil {
			c.checkResponseError(err)
			if e := aloEnChileno(err, cuerpo); e == err {
				return "", cuerpo, ErrAloRenovar
			}
		}
	}
	if err != nil {
		return "", cuerpo, err
	}
	id, err := aloIDHistoria(cuerpo)
	return id, cuerpo, err
}

func aloIDHistoria(cuerpo []byte) (string, error) {
	var r struct {
		Media struct {
			ID aloID `json:"id"`
			PK aloID `json:"pk"`
		} `json:"media"`
	}
	if err := json.Unmarshal(cuerpo, &r); err != nil {
		return "", fmt.Errorf("Instagram contestó raro (%s)", aloCorto(cuerpo))
	}
	if r.Media.ID != "" {
		return string(r.Media.ID), nil
	} else if r.Media.PK != "" {
		return string(r.Media.PK), nil
	}
	return "", fmt.Errorf("Instagram no confirmó la historia (%s)", aloCorto(cuerpo))
}

var aloSubidas = "https://i.instagram.com/rupload_igphoto/" // variable: la prueba apunta a un Instagram de mentira

func (c *Client) aloCabecerasWeb() http.Header {
	h := c.http.BuildHeaders(true, false)
	h.Set("x-requested-with", "XMLHttpRequest")
	h.Set("origin", c.GetEndpoint("base_url"))
	h.Set("referer", c.GetEndpoint("base_url")+"/")
	h.Set("sec-fetch-dest", "empty")
	h.Set("sec-fetch-mode", "cors")
	h.Set("sec-fetch-site", "same-site")
	return h
}

/* la sesión es de las antiguas (web): recibe y manda mensajes, pero no publica ni sube de todo */
var ErrAloRenovar = errors.New("tu Instagram está conectado con el sistema antiguo, que no deja publicar. Renueva la conexión en Cuentas conectadas ▸ Instagram (un minuto, una sola vez)")

var errAloEspera = errors.New("Instagram todavía está procesando la foto")

/* lo que Instagram contesta cuando no quiere, dicho para que la persona sepa qué hacer */
func aloEnChileno(err error, cuerpo []byte) error {
	t := strings.ToLower(string(cuerpo) + " " + err.Error())
	switch {
	case strings.Contains(t, "transcode") || strings.Contains(t, "media_needs_reupload") || strings.Contains(t, "not finished"):
		return errAloEspera
	case strings.Contains(t, "challenge_required") || strings.Contains(t, "checkpoint"):
		return errors.New("Instagram quiere comprobar que eres tú: abre Instagram en tu celu, acepta el aviso y prueba de nuevo")
	case strings.Contains(t, "login_required") || strings.Contains(t, "not logged in"):
		return errors.New("tu sesión de Instagram se cerró: conéctala de nuevo en Cuentas conectadas")
	case strings.Contains(t, "feedback_required") || strings.Contains(t, "please wait") || strings.Contains(t, "status code 429"):
		return errors.New("Instagram pidió esperar un rato antes de publicar de nuevo")
	}
	return err
}

func aloCorto(b []byte) string {
	s := strings.TrimSpace(string(b))
	if len(s) > 160 {
		s = s[:160] + "…"
	}
	return s
}
