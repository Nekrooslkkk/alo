package main

import (
	"strings"
	"testing"
)

/* el viaje entero: viene, llega, pasa contigo arriba, y se acerca a donde te bajas. La 506 y las otras 507 no confunden */
func TestViajeMicro(t *testing.T) {
	v := &viajeMicro{n: "507", cod: "PA1", baja: "PA9", hasta: "Metro Grecia"}
	p := func(l ...Micro) ParaderoVivo {
		return ParaderoVivo{Servicios: []ServicioMicro{{N: "506", Micros: []Micro{{M: 50, Pat: "OTRA"}}}, {N: "507", Micros: l}}}
	}
	pasos := []struct {
		cod  string
		p    ParaderoVivo
		dice string
		fin  bool
	}{
		{"PA1", p(Micro{M: 2400, Pat: "A"}, Micro{M: 5000, Pat: "B"}), "", false},
		{"PA1", ParaderoVivo{Falla: "red.cl no contesta"}, "", false},
		{"PA1", p(Micro{M: 1100, Pat: "A"}, Micro{M: 4000, Pat: "B"}), "Ya viene tu 507", false},
		{"PA1", p(Micro{M: 700, Pat: "A"}), "", false},
		{"PA1", p(Micro{M: 200, Pat: "A"}, Micro{M: 3000, Pat: "B"}), "", false},
		{"PA1", p(Micro{M: 2500, Pat: "B"}), "", false}, // A ya pasó: vas arriba
		{"PA9", p(Micro{M: 300, Pat: "Z"}), "", false},  // otra 507, más adelante
		{"PA9", p(Micro{M: 2000, Pat: "A"}), "", false},
		{"PA9", p(Micro{M: 600, Pat: "A"}), "Prepárate", true},
	}
	for i, x := range pasos {
		ti, te, fin := v.mirar(func(cod string) ParaderoVivo {
			if cod != x.cod {
				t.Fatalf("paso %d: preguntó por %s", i, cod)
			}
			return x.p
		})
		if (x.dice == "") != (ti == "") || !strings.HasPrefix(ti, x.dice) || fin != x.fin {
			t.Fatalf("paso %d: %q %q %v", i, ti, te, fin)
		}
	}
}
