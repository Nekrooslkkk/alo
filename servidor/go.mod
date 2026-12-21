module alo/servidor

go 1.26.0

require (
	alo/comun v0.0.0
	golang.org/x/crypto v0.62.0
)

require (
	github.com/emersion/go-imap v1.2.1
	github.com/emersion/go-message v0.18.2
	github.com/emersion/go-sasl v0.0.0-20241020182733-b788ff22d5a6
	github.com/emersion/go-smtp v0.26.0
	golang.org/x/sys v0.51.0
)

require (
	golang.org/x/net v0.65.0
	golang.org/x/text v0.45.0 // indirect
)

replace alo/comun => ../comun
