/* ALÓ! · emojis-todos.js — LO ESCRIBE scripts/emojis.py: no se edita a mano. Todos los emojis de Unicode, con nombre y palabras en español (CLDR). Cada línea:
   emoji ⇥ nombre ⇥ palabras ⇥ tonos de piel ⇥ versión (solo desde la 14: los equipos viejos no los traen) */
"use strict";
const EMOJIS_TODOS = [
["😀", "Caritas y emociones", `😀	cara sonriendo	divertido feliz sonrisa
😃	cara sonriendo con ojos grandes	divertido risa
😄	cara sonriendo con ojos sonrientes	abierta ojo sonrisa
😁	cara radiante con ojos sonrientes	ojo risa sonrisa
😆	cara sonriendo con los ojos cerrados	abierta boca risa
😅	cara sonriendo con sudor frío	risa
🤣	cara revolviéndose de la risa	carcajada ojos cerrados
😂	cara llorando de risa	felicidad lagrima
🙂	cara sonriendo ligeramente	sonrisa
🙃	cara al revés
🫠	cara derritiéndose	calor derretido derretirse desaparecer fundirse liquido		14.0
🫫	cara resquebrajándose	desmoronar enmascarar resiliencia revelar romper tension transformacion		18.0
😉	cara guiñando el ojo	guino
😊	cara feliz con ojos sonrientes	ojo rubor sonrisa
😇	cara sonriendo con aureola	angel halo sonrisa
🥰	cara sonriendo con corazones	adorar amor enamorada enamorado
😍	cara sonriendo con ojos de corazón	amor sonrisa
🤩	cara sonriendo con estrellas	sonrisa
😘	cara lanzando un beso
😗	cara besando	beso
☺️	cara sonriente	contorno relajado sonrisa
😚	cara besando con los ojos cerrados	beso cerrado ojo
😙	cara besando con ojos sonrientes	beso ojo sonrisa
🥲	cara sonriente con lágrima	agradecido aliviado emocionado orgulloso sonrisa
😋	cara saboreando comida	delicioso hambre rico
😛	cara sacando la lengua
😜	cara sacando la lengua y guiñando un ojo	guino
🤪	cara de loco	grande ojo pequeno
😝	cara con ojos cerrados y lengua fuera	ojo sabor
🤑	cara con lengua de dinero	boca
🤗	cara con manos abrazando	abrazo sonrisa
🤭	cara con mano sobre la boca	ostras vaya
🫢	cara con ojos abiertos y boca tapada	alucinar asombro increible sorpresa verguenza		14.0
🫣	cara tapada con ojo espiando	espiar fascinado mirar vistazo		14.0
🤫	cara pidiendo silencio	callado
🤔	cara pensativa	duda pensando
🫡	cara saludando	ejercito orden saludo sol vale		14.0
🤐	cara con la boca cerrada con cremallera
🤨	cara con ceja alzada	desconfiado esceptico
😐	cara neutral	inexpresivo
😑	cara sin expresión	inexpresion inexpresiva inexpresivo
😶	cara sin boca	callado silencio
🫥	cara con línea de puntos	depresivo deprimido desaparecer esconderse introvertido invisible		14.0
😶‍🌫️	cara entre las nubes	ausente cabeza niebla
😏	cara sonriendo con superioridad	listillo
😒	cara de desaprobación	insatisfaccion rechazo
🙄	cara con ojos en blanco	frustracion vueltos
😬	cara haciendo una mueca
😮‍💨	cara exhalando	alivio bocanada exhalar jadear resoplido silbar
🤥	cara de mentiroso	nariz pinocho
🫨	cara temblorosa	shock temblar terremoto vibrar		15.0
🙂‍↔️	cabeza negando	moviendose horizontalmente negar		15.1
🙂‍↕️	cabeza asintiendo	asentir moviendose verticalmente		15.1
😌	cara de alivio	aliviado
😔	cara desanimada	alicaido desanimado pensativo
😪	cara de sueño	dormir
🤤	cara babeando	baba
😴	cara durmiendo	dormido sueno zzz
🫩	cara con ojeras	agotado agotamiento cansado cansancio extenuacion extenuado ojos sueno		16.0
😷	cara con mascarilla médica	enfermo malo mascara
🤒	cara con termómetro	enfermo malo
🤕	cara con la cabeza vendada	dolor herida venda
🤢	cara de náuseas	vomitar
🤮	cara vomitando	enfermo malo vomitar
🤧	cara estornudando	estornudar estornudo panuelo
🥵	cara con calor	roja fiebre golpe sudor
🥶	cara con frío	congelada congelado helado
🥴	cara de grogui	atontado entonado intoxicado mareado
😵	cara mareada	mareo
😵‍💫	cara con ojos en espiral	hipnotizado indispuesto mareado mareo problema
🤯	cabeza explotando	explosion
🤠	cara con sombrero de vaquero	vaquera
🥳	cara de fiesta	capirote celebracion gorro matasuegras
🥸	cara disfrazada	careta disfraz disimulo gafas incognito nariz
😎	cara sonriendo con gafas de sol	guay
🤓	cara de empollón	friki friqui
🧐	cara con monóculo	aristocratico estirado
😕	cara de confusión	confuso
🫤	cara con boca diagonal	decepcion decepcionado esceptico inseguro vaya		14.0
😟	cara preocupada	preocupacion preocupado
🙁	cara con el ceño ligeramente fruncido
☹️	cara con el ceño fruncido
😮	cara con la boca abierta
😯	cara estupefacta	alucinado estupefacto sorprendido
😲	cara asombrada	alucinado asombrado pasmado
😳	cara sonrojada	colorado sonrojado
🫪	cara deformada	ansiedad conmocionado hinchado panico sorprendido vulnerable		17.0
🥺	cara suplicante	implorar ojos adorables piedad por favor
🥹	cara aguantándose las lágrimas	emocion emocionado llorar orgulloso resistir triste		14.0
😦	cara con el ceño fruncido y la boca abierta
😧	cara angustiada	angustia angustiado
😨	cara asustada	asustado miedo miedoso
😰	cara con ansiedad y sudor	frio
😥	cara triste pero aliviada	aliviado decepcionado menos mal
😢	cara llorando	lagrima llorar triste
😭	cara llorando fuerte	lagrima llorar triste
😱	cara gritando de miedo	asustado panico
😖	cara de frustración	frustrado
😣	cara desesperada	desesperacion frustracion
😞	cara decepcionada	decepcion decepcionado
😓	cara con sudor frío
😩	cara agotada	agotado cansado
😫	cara cansada	cansado
🥱	cara de bostezo	aburrido cansado dormido sueno
😤	cara resoplando	cabreo enfado
😡	cara cabreada	cabreo enfadado furia
😠	cara enfadada	enfadado histerico
🤬	cara con símbolos en la boca	maldecir palabrota simbolo
😈	cara sonriendo con cuernos	demonio sonrisa
👿	cara enfadada con cuernos	demonio diablo
💀	calavera	cara cuento monstruo muerte
☠️	calavera y huesos cruzados	cara muerte
💩	caca con ojos	comic mierda mojon
🤡	cara de payaso
👹	demonio japonés oni	cara cuento cuernos sonrisa
👺	demonio japonés tengu	cara cuento fantasia monstruo
👻	fantasma	cara criatura cuento monstruo
👽	alienígena	alien cara criatura extraterrestre ovni
👾	monstruo alienígena	alien cara criatura extraterrestre ovni
🤖	robot	cara monstruo
😺	gato sonriendo	cara feliz alegre sonrisa
😸	gato sonriendo con ojos sonrientes	cara sonriente sonrisa
😹	gato llorando de risa	cara lagrima
😻	gato sonriendo con ojos de corazón	cara enamorado
😼	gato haciendo una mueca	cara ironico sonrisa
😽	gato besando	beso cara carinoso
🙀	gato asustado	cara panico preocupacion sorpresa
😿	gato llorando	cara lagrima pena triste
😾	gato enfadado	cara
🙈	mono con los ojos tapados	cara mal prohibido
🙉	mono con los oídos tapados	cara mal prohibido
🙊	mono con la boca tapada	cara mal prohibido
💌	carta de amor	corazon correo
💘	corazón con flecha	amor emocion
💝	corazón con lazo	emocion san valentin
💖	corazón brillante	amor emocion
💗	corazón creciente	emocionado latido nervioso
💓	corazón latiendo	amor emocion latido
💞	corazones giratorios	corazon giratorio
💕	dos corazones	amantes amor corazon
💟	adorno de corazón
❣️	exclamación de corazón	puntuacion
💔	corazón roto	emocion partido
❤️‍🔥	corazón en llamas	amor fuego lujuria pasion
❤️‍🩹	corazón vendado	bien curarse mejor mejorar recuperacion salud
❤️	corazón rojo	emocion
🩷	corazón rosa	amor bonito gustar		15.0
🧡	corazón naranja	emocion
💛	corazón amarillo	emocion
💚	corazón verde	emocion
💙	corazón azul	emocion
🩵	corazón azul claro	celeste cian		15.0
💜	corazón morado	emocion
🤎	corazón marrón	emocion
🖤	corazón negro
🩶	corazón gris	pizarra plata		15.0
🤍	corazón blanco	emocion
💋	marca de beso	labios romance
💯	cien puntos	100 pleno
💢	símbolo de enfado	comic enfadado
🫯	nube de pelea	alboroto altercado bronca desacuerdo discusion lucha		17.0
💥	colisión	comic
💫	símbolo de mareo	comic emocion estrella
💦	gotas de sudor	comic emocion
💨	salir corriendo	carrera comic correr humo
🕳️	agujero	orificio
💬	bocadillo de diálogo	comic conversacion
👁️‍🗨️	ojo en bocadillo de texto	testigo
🗨️	bocadillo de diálogo por la izquierda	burbuja conversacion
🗯️	bocadillo de enfado por la derecha	cabreo rabia
💭	bocadillo de pensamiento	burbuja comic
💤	símbolo de sueño	comic dormir zzz`],
["👋", "Gente y gestos", `👋	mano saludando	agitar saludar saludo	👋🏻 👋🏼 👋🏽 👋🏾 👋🏿
🤚	dorso de la mano	levantado	🤚🏻 🤚🏼 🤚🏽 🤚🏾 🤚🏿
🖐️	mano abierta	dedo	🖐🏻 🖐🏼 🖐🏽 🖐🏾 🖐🏿
✋	mano levantada	choca esos cinco	✋🏻 ✋🏼 ✋🏽 ✋🏾 ✋🏿
🖖	saludo vulcano	mano spock	🖖🏻 🖖🏼 🖖🏽 🖖🏾 🖖🏿
🫱	mano hacia la derecha		🫱🏻 🫱🏼 🫱🏽 🫱🏾 🫱🏿	14.0
🫲	mano hacia la izquierda		🫲🏻 🫲🏼 🫲🏽 🫲🏾 🫲🏿	14.0
🫳	mano con la palma hacia abajo	bajar descartar fuera quita rechazar	🫳🏻 🫳🏼 🫳🏽 🫳🏾 🫳🏿	14.0
🫴	mano con la palma hacia arriba	acercate dame ofrecer trae ven	🫴🏻 🫴🏼 🫴🏽 🫴🏾 🫴🏿	14.0
🫷	mano empujando hacia la izquierda	choca esos cinco detener empujar rechazar stop	🫷🏻 🫷🏼 🫷🏽 🫷🏾 🫷🏿	15.0
🫸	mano empujando hacia la derecha	choca esos cinco detener empujar rechazar stop	🫸🏻 🫸🏼 🫸🏽 🫸🏾 🫸🏿	15.0
👌	señal de aprobación con la mano		👌🏻 👌🏼 👌🏽 👌🏾 👌🏿
🤌	dedos juntos apuntando hacia arriba	gesto italia italiano mano sarcasmo	🤌🏻 🤌🏼 🤌🏽 🤌🏾 🤌🏿
🤏	mano pellizcando	pellizco poco poquito	🤏🏻 🤏🏼 🤏🏽 🤏🏾 🤏🏿
✌️	mano con señal de victoria		✌🏻 ✌🏼 ✌🏽 ✌🏾 ✌🏿
🤞	dedos cruzados	cruzar mano suerte	🤞🏻 🤞🏼 🤞🏽 🤞🏾 🤞🏿
🫰	mano con dedo índice y pulgar cruzados	amor caro chasquido corazon dinero	🫰🏻 🫰🏼 🫰🏽 🫰🏾 🫰🏿	14.0
🤟	gesto de te quiero	mano	🤟🏻 🤟🏼 🤟🏽 🤟🏾 🤟🏿
🤘	mano haciendo el signo de cuernos	dedo rock	🤘🏻 🤘🏼 🤘🏽 🤘🏾 🤘🏿
🤙	mano haciendo el gesto de llamar	menique pulgar	🤙🏻 🤙🏼 🤙🏽 🤙🏾 🤙🏿
👈	dorso de mano con índice a la izquierda	dedo	👈🏻 👈🏼 👈🏽 👈🏾 👈🏿
👉	dorso de mano con índice a la derecha	dedo	👉🏻 👉🏼 👉🏽 👉🏾 👉🏿
👆	dorso de mano con índice hacia arriba	apuntar dedo	👆🏻 👆🏼 👆🏽 👆🏾 👆🏿
🖕	dedo corazón hacia arriba	mano peineta	🖕🏻 🖕🏼 🖕🏽 🖕🏾 🖕🏿
👇	dorso de mano con índice hacia abajo	apuntar dedo	👇🏻 👇🏼 👇🏽 👇🏾 👇🏿
☝️	dedo índice hacia arriba	apuntar mano	☝🏻 ☝🏼 ☝🏽 ☝🏾 ☝🏿
🫵	dedo índice apuntándote a ti	apuntar	🫵🏻 🫵🏼 🫵🏽 🫵🏾 🫵🏿	14.0
👍	pulgar hacia arriba	mano senal	👍🏻 👍🏼 👍🏽 👍🏾 👍🏿
👎	pulgar hacia abajo	mano senal	👎🏻 👎🏼 👎🏽 👎🏾 👎🏿
🫹	pulgar hacia la izquierda	agarrar eso esto neutral senalar	🫹🏻 🫹🏼 🫹🏽 🫹🏾 🫹🏿	18.0
🫺	pulgar hacia la derecha	agarrar eso esto neutral senalar	🫺🏻 🫺🏼 🫺🏽 🫺🏾 🫺🏿	18.0
✊	puño en alto	cerrado mano punetazo	✊🏻 ✊🏼 ✊🏽 ✊🏾 ✊🏿
👊	puño cerrado	punetazo	👊🏻 👊🏼 👊🏽 👊🏾 👊🏿
🤛	puño hacia la izquierda		🤛🏻 🤛🏼 🤛🏽 🤛🏾 🤛🏿
🤜	puño hacia la derecha		🤜🏻 🤜🏼 🤜🏽 🤜🏾 🤜🏿
👏	manos aplaudiendo	aplaudir palmas senal	👏🏻 👏🏼 👏🏽 👏🏾 👏🏿
🙌	manos levantadas celebrando	celebracion gesto hurra mano	🙌🏻 🙌🏼 🙌🏽 🙌🏾 🙌🏿
🫶	manos formando un corazón	amor	🫶🏻 🫶🏼 🫶🏽 🫶🏾 🫶🏿	14.0
👐	manos abiertas		👐🏻 👐🏼 👐🏽 👐🏾 👐🏿
🤲	palmas hacia arriba juntas	oracion	🤲🏻 🤲🏼 🤲🏽 🤲🏾 🤲🏿
🤝	apretón de manos	acuerdo	🤝🏻 🤝🏼 🤝🏽 🤝🏾 🤝🏿 🫱🏻‍🫲🏼 🫱🏻‍🫲🏽 🫱🏻‍🫲🏾 🫱🏻‍🫲🏿 🫱🏼‍🫲🏻 🫱🏼‍🫲🏽 🫱🏼‍🫲🏾 🫱🏼‍🫲🏿 🫱🏽‍🫲🏻 🫱🏽‍🫲🏼 🫱🏽‍🫲🏾 🫱🏽‍🫲🏿 🫱🏾‍🫲🏻 🫱🏾‍🫲🏼 🫱🏾‍🫲🏽 🫱🏾‍🫲🏿 🫱🏿‍🫲🏻 🫱🏿‍🫲🏼 🫱🏿‍🫲🏽 🫱🏿‍🫲🏾
🙏	manos en oración	gracias mano orar por favor rezar	🙏🏻 🙏🏼 🙏🏽 🙏🏾 🙏🏿
✍️	mano escribiendo	escribir lapiz	✍🏻 ✍🏼 ✍🏽 ✍🏾 ✍🏿
💅	pintarse las uñas	cosmetica esmalte manicura	💅🏻 💅🏼 💅🏽 💅🏾 💅🏿
🤳	selfi	autofoto camara selfie telefono	🤳🏻 🤳🏼 🤳🏽 🤳🏾 🤳🏿
💪	bíceps flexionado	comic fuerte musculo	💪🏻 💪🏼 💪🏽 💪🏾 💪🏿
🦾	brazo mecánico	accesibilidad ortopedia protesis
🦿	pierna mecánica	accesibilidad ortopedia protesis
🦵	pierna	extremidad patada	🦵🏻 🦵🏼 🦵🏽 🦵🏾 🦵🏿
🦶	pie	patada pisoton	🦶🏻 🦶🏼 🦶🏽 🦶🏾 🦶🏿
👂	oreja	cuerpo	👂🏻 👂🏼 👂🏽 👂🏾 👂🏿
🦻	oreja con audífono	accesibilidad protesis auditiva sordo	🦻🏻 🦻🏼 🦻🏽 🦻🏾 🦻🏿
👃	nariz	cuerpo	👃🏻 👃🏼 👃🏽 👃🏾 👃🏿
🧠	cerebro	inteligente
🫀	corazón humano	anatomia cardiologia latido organo pulso
🫁	pulmones	exhalar inhalar organo respiracion respirar
🦷	diente	dentista molar muela
🦴	hueso	esqueleto
👀	ojos	cara
👁️	ojo	cuerpo
👅	lengua	cuerpo
👄	boca	labios
🫦	labio mordido	ansioso incomodo ligar miedo nervioso preocupado		14.0
👶	bebé	joven nino	👶🏻 👶🏼 👶🏽 👶🏾 👶🏿
🧒	infante	crio genero joven neutro	🧒🏻 🧒🏼 🧒🏽 🧒🏾 🧒🏿
👦	niño	joven	👦🏻 👦🏼 👦🏽 👦🏾 👦🏿
👧	niña	chica joven	👧🏻 👧🏼 👧🏽 👧🏾 👧🏿
🧑	persona adulta	genero neutro	🧑🏻 🧑🏼 🧑🏽 🧑🏾 🧑🏿
👱	persona adulta rubia	rubias rubio rubios	👱🏻 👱🏼 👱🏽 👱🏾 👱🏿
👨	hombre	adulto	👨🏻 👨🏼 👨🏽 👨🏾 👨🏿
🧔	persona con barba	barbas barbudo	🧔🏻 🧔🏼 🧔🏽 🧔🏾 🧔🏿
🧔‍♂️	hombre: barba	hombre	🧔🏻‍♂️ 🧔🏼‍♂️ 🧔🏽‍♂️ 🧔🏾‍♂️ 🧔🏿‍♂️
🧔‍♀️	mujer: barba	mujer	🧔🏻‍♀️ 🧔🏼‍♀️ 🧔🏽‍♀️ 🧔🏾‍♀️ 🧔🏿‍♀️
👨‍🦰	hombre: pelo pelirrojo	adulto hombre	👨🏻‍🦰 👨🏼‍🦰 👨🏽‍🦰 👨🏾‍🦰 👨🏿‍🦰
👨‍🦱	hombre: pelo rizado	adulto hombre	👨🏻‍🦱 👨🏼‍🦱 👨🏽‍🦱 👨🏾‍🦱 👨🏿‍🦱
👨‍🦳	hombre: pelo blanco	adulto hombre	👨🏻‍🦳 👨🏼‍🦳 👨🏽‍🦳 👨🏾‍🦳 👨🏿‍🦳
👨‍🦲	hombre: sin pelo	adulto hombre	👨🏻‍🦲 👨🏼‍🦲 👨🏽‍🦲 👨🏾‍🦲 👨🏿‍🦲
👩	mujer	adulta	👩🏻 👩🏼 👩🏽 👩🏾 👩🏿
👩‍🦰	mujer: pelo pelirrojo	adulta mujer	👩🏻‍🦰 👩🏼‍🦰 👩🏽‍🦰 👩🏾‍🦰 👩🏿‍🦰
🧑‍🦰	persona adulta: pelo pelirrojo	genero neutro adulta	🧑🏻‍🦰 🧑🏼‍🦰 🧑🏽‍🦰 🧑🏾‍🦰 🧑🏿‍🦰
👩‍🦱	mujer: pelo rizado	adulta mujer	👩🏻‍🦱 👩🏼‍🦱 👩🏽‍🦱 👩🏾‍🦱 👩🏿‍🦱
🧑‍🦱	persona adulta: pelo rizado	genero neutro adulta	🧑🏻‍🦱 🧑🏼‍🦱 🧑🏽‍🦱 🧑🏾‍🦱 🧑🏿‍🦱
👩‍🦳	mujer: pelo blanco	adulta mujer	👩🏻‍🦳 👩🏼‍🦳 👩🏽‍🦳 👩🏾‍🦳 👩🏿‍🦳
🧑‍🦳	persona adulta: pelo blanco	genero neutro adulta	🧑🏻‍🦳 🧑🏼‍🦳 🧑🏽‍🦳 🧑🏾‍🦳 🧑🏿‍🦳
👩‍🦲	mujer: sin pelo	adulta mujer	👩🏻‍🦲 👩🏼‍🦲 👩🏽‍🦲 👩🏾‍🦲 👩🏿‍🦲
🧑‍🦲	persona adulta: sin pelo	genero neutro adulta	🧑🏻‍🦲 🧑🏼‍🦲 🧑🏽‍🦲 🧑🏾‍🦲 🧑🏿‍🦲
👱‍♀️	mujer rubia	rubiales	👱🏻‍♀️ 👱🏼‍♀️ 👱🏽‍♀️ 👱🏾‍♀️ 👱🏿‍♀️
👱‍♂️	hombre rubio	rubiales	👱🏻‍♂️ 👱🏼‍♂️ 👱🏽‍♂️ 👱🏾‍♂️ 👱🏿‍♂️
🧓	persona mayor	adulto genero neutro especificado maduro	🧓🏻 🧓🏼 🧓🏽 🧓🏾 🧓🏿
👴	anciano	hombre mayor	👴🏻 👴🏼 👴🏽 👴🏾 👴🏿
👵	anciana	mayor mujer	👵🏻 👵🏼 👵🏽 👵🏾 👵🏿
🙍	persona frunciendo el ceño	fruncido gesto	🙍🏻 🙍🏼 🙍🏽 🙍🏾 🙍🏿
🙍‍♂️	hombre frunciendo el ceño	fruncido gesto	🙍🏻‍♂️ 🙍🏼‍♂️ 🙍🏽‍♂️ 🙍🏾‍♂️ 🙍🏿‍♂️
🙍‍♀️	mujer frunciendo el ceño	fruncido gesto	🙍🏻‍♀️ 🙍🏼‍♀️ 🙍🏽‍♀️ 🙍🏾‍♀️ 🙍🏿‍♀️
🙎	persona haciendo pucheros	gesto	🙎🏻 🙎🏼 🙎🏽 🙎🏾 🙎🏿
🙎‍♂️	hombre haciendo pucheros	gesto	🙎🏻‍♂️ 🙎🏼‍♂️ 🙎🏽‍♂️ 🙎🏾‍♂️ 🙎🏿‍♂️
🙎‍♀️	mujer haciendo pucheros	gesto	🙎🏻‍♀️ 🙎🏼‍♀️ 🙎🏽‍♀️ 🙎🏾‍♀️ 🙎🏿‍♀️
🙅	persona haciendo el gesto de "no"	mano prohibido	🙅🏻 🙅🏼 🙅🏽 🙅🏾 🙅🏿
🙅‍♂️	hombre haciendo el gesto de "no"	mano prohibido	🙅🏻‍♂️ 🙅🏼‍♂️ 🙅🏽‍♂️ 🙅🏾‍♂️ 🙅🏿‍♂️
🙅‍♀️	mujer haciendo el gesto de "no"	mano prohibido	🙅🏻‍♀️ 🙅🏼‍♀️ 🙅🏽‍♀️ 🙅🏾‍♀️ 🙅🏿‍♀️
🙆	persona haciendo el gesto de "de acuerdo"	mano vale	🙆🏻 🙆🏼 🙆🏽 🙆🏾 🙆🏿
🙆‍♂️	hombre haciendo el gesto de "de acuerdo"	mano vale	🙆🏻‍♂️ 🙆🏼‍♂️ 🙆🏽‍♂️ 🙆🏾‍♂️ 🙆🏿‍♂️
🙆‍♀️	mujer haciendo el gesto de "de acuerdo"	mano vale	🙆🏻‍♀️ 🙆🏼‍♀️ 🙆🏽‍♀️ 🙆🏾‍♀️ 🙆🏿‍♀️
💁	persona de mostrador de información	mano	💁🏻 💁🏼 💁🏽 💁🏾 💁🏿
💁‍♂️	empleado de mostrador de información	hombre mano	💁🏻‍♂️ 💁🏼‍♂️ 💁🏽‍♂️ 💁🏾‍♂️ 💁🏿‍♂️
💁‍♀️	empleada de mostrador de información	mano mujer	💁🏻‍♀️ 💁🏼‍♀️ 💁🏽‍♀️ 💁🏾‍♀️ 💁🏿‍♀️
🙋	persona con la mano levantada	feliz gesto levantar	🙋🏻 🙋🏼 🙋🏽 🙋🏾 🙋🏿
🙋‍♂️	hombre con la mano levantada	gesto levantar	🙋🏻‍♂️ 🙋🏼‍♂️ 🙋🏽‍♂️ 🙋🏾‍♂️ 🙋🏿‍♂️
🙋‍♀️	mujer con la mano levantada	gesto levantar	🙋🏻‍♀️ 🙋🏼‍♀️ 🙋🏽‍♀️ 🙋🏾‍♀️ 🙋🏿‍♀️
🧏	persona sorda	accesibilidad escuchar oido oir sordera	🧏🏻 🧏🏼 🧏🏽 🧏🏾 🧏🏿
🧏‍♂️	hombre sordo	sordera	🧏🏻‍♂️ 🧏🏼‍♂️ 🧏🏽‍♂️ 🧏🏾‍♂️ 🧏🏿‍♂️
🧏‍♀️	mujer sorda	sordera	🧏🏻‍♀️ 🧏🏼‍♀️ 🧏🏽‍♀️ 🧏🏾‍♀️ 🧏🏿‍♀️
🙇	persona haciendo una reverencia	disculpa gesto perdon	🙇🏻 🙇🏼 🙇🏽 🙇🏾 🙇🏿
🙇‍♂️	hombre haciendo una reverencia	disculpa gesto perdon	🙇🏻‍♂️ 🙇🏼‍♂️ 🙇🏽‍♂️ 🙇🏾‍♂️ 🙇🏿‍♂️
🙇‍♀️	mujer haciendo una reverencia	disculpa gesto perdon	🙇🏻‍♀️ 🙇🏼‍♀️ 🙇🏽‍♀️ 🙇🏾‍♀️ 🙇🏿‍♀️
🤦	persona con la mano en la frente	facepalm incredulidad	🤦🏻 🤦🏼 🤦🏽 🤦🏾 🤦🏿
🤦‍♂️	hombre con la mano en la frente	facepalm incredulidad	🤦🏻‍♂️ 🤦🏼‍♂️ 🤦🏽‍♂️ 🤦🏾‍♂️ 🤦🏿‍♂️
🤦‍♀️	mujer con la mano en la frente	facepalm incredulidad	🤦🏻‍♀️ 🤦🏼‍♀️ 🤦🏽‍♀️ 🤦🏾‍♀️ 🤦🏿‍♀️
🤷	persona encogida de hombros	duda encogerse indiferencia	🤷🏻 🤷🏼 🤷🏽 🤷🏾 🤷🏿
🤷‍♂️	hombre encogido de hombros	duda encogerse indiferencia	🤷🏻‍♂️ 🤷🏼‍♂️ 🤷🏽‍♂️ 🤷🏾‍♂️ 🤷🏿‍♂️
🤷‍♀️	mujer encogida de hombros	duda encogerse indiferencia	🤷🏻‍♀️ 🤷🏼‍♀️ 🤷🏽‍♀️ 🤷🏾‍♀️ 🤷🏿‍♀️
🧑‍⚕️	profesional sanitario	doctor enfermero medico salud terapeuta	🧑🏻‍⚕️ 🧑🏼‍⚕️ 🧑🏽‍⚕️ 🧑🏾‍⚕️ 🧑🏿‍⚕️
👨‍⚕️	profesional sanitario hombre	doctor enfermero medico terapeuta	👨🏻‍⚕️ 👨🏼‍⚕️ 👨🏽‍⚕️ 👨🏾‍⚕️ 👨🏿‍⚕️
👩‍⚕️	profesional sanitario mujer	doctora enfermera medica sanitaria terapeuta	👩🏻‍⚕️ 👩🏼‍⚕️ 👩🏽‍⚕️ 👩🏾‍⚕️ 👩🏿‍⚕️
🧑‍🎓	estudiante	graduado licenciado universitario	🧑🏻‍🎓 🧑🏼‍🎓 🧑🏽‍🎓 🧑🏾‍🎓 🧑🏿‍🎓
👨‍🎓	estudiante hombre	graduado licenciado universitario	👨🏻‍🎓 👨🏼‍🎓 👨🏽‍🎓 👨🏾‍🎓 👨🏿‍🎓
👩‍🎓	estudiante mujer	graduada licenciada universitaria	👩🏻‍🎓 👩🏼‍🎓 👩🏽‍🎓 👩🏾‍🎓 👩🏿‍🎓
🧑‍🏫	docente	educador ensenanza instructor maestro profesor	🧑🏻‍🏫 🧑🏼‍🏫 🧑🏽‍🏫 🧑🏾‍🏫 🧑🏿‍🏫
👨‍🏫	docente hombre	educador instructor maestro profesor	👨🏻‍🏫 👨🏼‍🏫 👨🏽‍🏫 👨🏾‍🏫 👨🏿‍🏫
👩‍🏫	docente mujer	educadora instructora maestra profesora	👩🏻‍🏫 👩🏼‍🏫 👩🏽‍🏫 👩🏾‍🏫 👩🏿‍🏫
🧑‍⚖️	fiscal	juez juicio magistrado	🧑🏻‍⚖️ 🧑🏼‍⚖️ 🧑🏽‍⚖️ 🧑🏾‍⚖️ 🧑🏿‍⚖️
👨‍⚖️	fiscal hombre	juez justicia magistrado	👨🏻‍⚖️ 👨🏼‍⚖️ 👨🏽‍⚖️ 👨🏾‍⚖️ 👨🏿‍⚖️
👩‍⚖️	fiscal mujer	jueza justicia magistrada	👩🏻‍⚖️ 👩🏼‍⚖️ 👩🏽‍⚖️ 👩🏾‍⚖️ 👩🏿‍⚖️
🧑‍🌾	profesional de la agricultura	agricultor cultivador granjero jardinero labrador	🧑🏻‍🌾 🧑🏼‍🌾 🧑🏽‍🌾 🧑🏾‍🌾 🧑🏿‍🌾
👨‍🌾	profesional de la agricultura hombre	agricultor campo granjero labrador	👨🏻‍🌾 👨🏼‍🌾 👨🏽‍🌾 👨🏾‍🌾 👨🏿‍🌾
👩‍🌾	profesional de la agricultura mujer	agricultora campo granjera labradora	👩🏻‍🌾 👩🏼‍🌾 👩🏽‍🌾 👩🏾‍🌾 👩🏿‍🌾
🧑‍🍳	chef	cocinero cocinillas guisandero pinche	🧑🏻‍🍳 🧑🏼‍🍳 🧑🏽‍🍳 🧑🏾‍🍳 🧑🏿‍🍳
👨‍🍳	chef hombre	cocinero pinche	👨🏻‍🍳 👨🏼‍🍳 👨🏽‍🍳 👨🏾‍🍳 👨🏿‍🍳
👩‍🍳	chef mujer	cocinera pinche	👩🏻‍🍳 👩🏼‍🍳 👩🏽‍🍳 👩🏾‍🍳 👩🏿‍🍳
🧑‍🔧	profesional de la mecánica	electricista fontanero mecanico operario tecnico	🧑🏻‍🔧 🧑🏼‍🔧 🧑🏽‍🔧 🧑🏾‍🔧 🧑🏿‍🔧
👨‍🔧	profesional de la mecánica hombre	electricista fontanero mecanico operario	👨🏻‍🔧 👨🏼‍🔧 👨🏽‍🔧 👨🏾‍🔧 👨🏿‍🔧
👩‍🔧	profesional de la mecánica mujer	electricista fontanera operaria	👩🏻‍🔧 👩🏼‍🔧 👩🏽‍🔧 👩🏾‍🔧 👩🏿‍🔧
🧑‍🏭	profesional industrial	fabrica montaje obrero operario trabajador	🧑🏻‍🏭 🧑🏼‍🏭 🧑🏽‍🏭 🧑🏾‍🏭 🧑🏿‍🏭
👨‍🏭	profesional industrial hombre	fabrica montaje obrero operario trabajador	👨🏻‍🏭 👨🏼‍🏭 👨🏽‍🏭 👨🏾‍🏭 👨🏿‍🏭
👩‍🏭	profesional industrial mujer	fabrica montaje obrera operaria trabajadora	👩🏻‍🏭 👩🏼‍🏭 👩🏽‍🏭 👩🏾‍🏭 👩🏿‍🏭
🧑‍💼	oficinista	arquitecto director ejecutivo empresa	🧑🏻‍💼 🧑🏼‍💼 🧑🏽‍💼 🧑🏾‍💼 🧑🏿‍💼
👨‍💼	oficinista hombre	director ejecutivo empresa oficina	👨🏻‍💼 👨🏼‍💼 👨🏽‍💼 👨🏾‍💼 👨🏿‍💼
👩‍💼	oficinista mujer	directora ejecutiva empresa oficina	👩🏻‍💼 👩🏼‍💼 👩🏽‍💼 👩🏾‍💼 👩🏿‍💼
🧑‍🔬	profesional de la ciencia	biologo cientifico fisico investigador quimico	🧑🏻‍🔬 🧑🏼‍🔬 🧑🏽‍🔬 🧑🏾‍🔬 🧑🏿‍🔬
👨‍🔬	profesional de la ciencia hombre	biologo cientifico fisico quimico	👨🏻‍🔬 👨🏼‍🔬 👨🏽‍🔬 👨🏾‍🔬 👨🏿‍🔬
👩‍🔬	profesional de la ciencia mujer	biologa cientifica fisica quimica	👩🏻‍🔬 👩🏼‍🔬 👩🏽‍🔬 👩🏾‍🔬 👩🏿‍🔬
🧑‍💻	profesional de la tecnología	desarrollador informatico programador software tecnologo	🧑🏻‍💻 🧑🏼‍💻 🧑🏽‍💻 🧑🏾‍💻 🧑🏿‍💻
👨‍💻	profesional de la tecnología hombre	desarrollador informatico programador tecnologo	👨🏻‍💻 👨🏼‍💻 👨🏽‍💻 👨🏾‍💻 👨🏿‍💻
👩‍💻	profesional de la tecnología mujer	desarrolladora informatica programadora tecnologa	👩🏻‍💻 👩🏼‍💻 👩🏽‍💻 👩🏾‍💻 👩🏿‍💻
🧑‍🎤	cantante	artista estrella rock	🧑🏻‍🎤 🧑🏼‍🎤 🧑🏽‍🎤 🧑🏾‍🎤 🧑🏿‍🎤
👨‍🎤	cantante hombre	artista estrella rock	👨🏻‍🎤 👨🏼‍🎤 👨🏽‍🎤 👨🏾‍🎤 👨🏿‍🎤
👩‍🎤	cantante mujer	artista estrella rock	👩🏻‍🎤 👩🏼‍🎤 👩🏽‍🎤 👩🏾‍🎤 👩🏿‍🎤
🧑‍🎨	artista	paleta pintor pinturas	🧑🏻‍🎨 🧑🏼‍🎨 🧑🏽‍🎨 🧑🏾‍🎨 🧑🏿‍🎨
👨‍🎨	artista hombre	paleta pintor pinturas	👨🏻‍🎨 👨🏼‍🎨 👨🏽‍🎨 👨🏾‍🎨 👨🏿‍🎨
👩‍🎨	artista mujer	paleta pintora pinturas	👩🏻‍🎨 👩🏼‍🎨 👩🏽‍🎨 👩🏾‍🎨 👩🏿‍🎨
🧑‍✈️	piloto	avion capitan vuelo	🧑🏻‍✈️ 🧑🏼‍✈️ 🧑🏽‍✈️ 🧑🏾‍✈️ 🧑🏿‍✈️
👨‍✈️	piloto hombre	avion capitan vuelo	👨🏻‍✈️ 👨🏼‍✈️ 👨🏽‍✈️ 👨🏾‍✈️ 👨🏿‍✈️
👩‍✈️	piloto mujer	avion capitana vuelo	👩🏻‍✈️ 👩🏼‍✈️ 👩🏽‍✈️ 👩🏾‍✈️ 👩🏿‍✈️
🧑‍🚀	astronauta	cohete espacio	🧑🏻‍🚀 🧑🏼‍🚀 🧑🏽‍🚀 🧑🏾‍🚀 🧑🏿‍🚀
👨‍🚀	astronauta hombre	cohete espacio	👨🏻‍🚀 👨🏼‍🚀 👨🏽‍🚀 👨🏾‍🚀 👨🏿‍🚀
👩‍🚀	astronauta mujer	cohete espacio	👩🏻‍🚀 👩🏼‍🚀 👩🏽‍🚀 👩🏾‍🚀 👩🏿‍🚀
🧑‍🚒	bombero	camion manguera	🧑🏻‍🚒 🧑🏼‍🚒 🧑🏽‍🚒 🧑🏾‍🚒 🧑🏿‍🚒
👨‍🚒	bombero hombre	apagafuegos camion manguera	👨🏻‍🚒 👨🏼‍🚒 👨🏽‍🚒 👨🏾‍🚒 👨🏿‍🚒
👩‍🚒	bombera	apagafuegos mujera camion manguera	👩🏻‍🚒 👩🏼‍🚒 👩🏽‍🚒 👩🏾‍🚒 👩🏿‍🚒
👮	agente de policía	personas	👮🏻 👮🏼 👮🏽 👮🏾 👮🏿
👮‍♂️	agente de policía hombre	poli	👮🏻‍♂️ 👮🏼‍♂️ 👮🏽‍♂️ 👮🏾‍♂️ 👮🏿‍♂️
👮‍♀️	agente de policía mujer	poli	👮🏻‍♀️ 👮🏼‍♀️ 👮🏽‍♀️ 👮🏾‍♀️ 👮🏿‍♀️
🕵️	detective	cara espia	🕵🏻 🕵🏼 🕵🏽 🕵🏾 🕵🏿
🕵️‍♂️	detective hombre	agente espia investigador	🕵🏻‍♂️ 🕵🏼‍♂️ 🕵🏽‍♂️ 🕵🏾‍♂️ 🕵🏿‍♂️
🕵️‍♀️	detective mujer	agente espia investigadora	🕵🏻‍♀️ 🕵🏼‍♀️ 🕵🏽‍♀️ 🕵🏾‍♀️ 🕵🏿‍♀️
💂	guardia	real britanica	💂🏻 💂🏼 💂🏽 💂🏾 💂🏿
💂‍♂️	guardia hombre	vigilante	💂🏻‍♂️ 💂🏼‍♂️ 💂🏽‍♂️ 💂🏾‍♂️ 💂🏿‍♂️
💂‍♀️	guardia mujer	vigilante	💂🏻‍♀️ 💂🏼‍♀️ 💂🏽‍♀️ 💂🏾‍♀️ 💂🏿‍♀️
🥷	ninja	furtivo guerrero luchador oculto sigilo	🥷🏻 🥷🏼 🥷🏽 🥷🏾 🥷🏿
👷	profesional de la construcción	casco obrero trabajador	👷🏻 👷🏼 👷🏽 👷🏾 👷🏿
👷‍♂️	profesional de la construcción hombre	albanil obrero trabajador	👷🏻‍♂️ 👷🏼‍♂️ 👷🏽‍♂️ 👷🏾‍♂️ 👷🏿‍♂️
👷‍♀️	profesional de la construcción mujer	albanila obrera trabajadora	👷🏻‍♀️ 👷🏼‍♀️ 👷🏽‍♀️ 👷🏾‍♀️ 👷🏿‍♀️
🫅	persona con corona	majestad monarca monarquia noble real realeza	🫅🏻 🫅🏼 🫅🏽 🫅🏾 🫅🏿	14.0
🤴	príncipe	corona	🤴🏻 🤴🏼 🤴🏽 🤴🏾 🤴🏿
👸	princesa	cuento fantasia hadas	👸🏻 👸🏼 👸🏽 👸🏾 👸🏿
👳	persona con turbante		👳🏻 👳🏼 👳🏽 👳🏾 👳🏿
👳‍♂️	hombre con turbante		👳🏻‍♂️ 👳🏼‍♂️ 👳🏽‍♂️ 👳🏾‍♂️ 👳🏿‍♂️
👳‍♀️	mujer con turbante		👳🏻‍♀️ 👳🏼‍♀️ 👳🏽‍♀️ 👳🏾‍♀️ 👳🏿‍♀️
👲	persona con gorro chino	gua mao	👲🏻 👲🏼 👲🏽 👲🏾 👲🏿
🧕	mujer con hiyab	panuelo	🧕🏻 🧕🏼 🧕🏽 🧕🏾 🧕🏿
🤵	persona con esmoquin	novio	🤵🏻 🤵🏼 🤵🏽 🤵🏾 🤵🏿
🤵‍♂️	hombre con esmoquin		🤵🏻‍♂️ 🤵🏼‍♂️ 🤵🏽‍♂️ 🤵🏾‍♂️ 🤵🏿‍♂️
🤵‍♀️	mujer con esmoquin		🤵🏻‍♀️ 🤵🏼‍♀️ 🤵🏽‍♀️ 🤵🏾‍♀️ 🤵🏿‍♀️
👰	persona con velo	boda novia	👰🏻 👰🏼 👰🏽 👰🏾 👰🏿
👰‍♂️	hombre con velo	boda novio	👰🏻‍♂️ 👰🏼‍♂️ 👰🏽‍♂️ 👰🏾‍♂️ 👰🏿‍♂️
👰‍♀️	mujer con velo	boda novia	👰🏻‍♀️ 👰🏼‍♀️ 👰🏽‍♀️ 👰🏾‍♀️ 👰🏿‍♀️
🤰	mujer embarazada		🤰🏻 🤰🏼 🤰🏽 🤰🏾 🤰🏿
🫃	hombre embarazado	barriga hinchado hinchazon inflado lleno	🫃🏻 🫃🏼 🫃🏽 🫃🏾 🫃🏿	14.0
🫄	persona embarazada	barriga embarazo gestacion hinchazon	🫄🏻 🫄🏼 🫄🏽 🫄🏾 🫄🏿	14.0
🤱	lactancia materna	amamantar bebe dar pecho	🤱🏻 🤱🏼 🤱🏽 🤱🏾 🤱🏿
👩‍🍼	mujer alimentando a bebé	alimentar amamantar lactancia	👩🏻‍🍼 👩🏼‍🍼 👩🏽‍🍼 👩🏾‍🍼 👩🏿‍🍼
👨‍🍼	hombre alimentando a bebé	alimentar amamantar lactancia	👨🏻‍🍼 👨🏼‍🍼 👨🏽‍🍼 👨🏾‍🍼 👨🏿‍🍼
🧑‍🍼	persona alimentando a bebé	alimentar amamantar lactancia	🧑🏻‍🍼 🧑🏼‍🍼 🧑🏽‍🍼 🧑🏾‍🍼 🧑🏿‍🍼
👼	bebé ángel	cara cuento	👼🏻 👼🏼 👼🏽 👼🏾 👼🏿
🎅	Papá Noel	celebracion claus cuento fantasia feliz fiestas navidad padre santa	🎅🏻 🎅🏼 🎅🏽 🎅🏾 🎅🏿
🤶	Mamá Noel	celebracion claus cuento fantasia feliz fiestas madre navidad santa	🤶🏻 🤶🏼 🤶🏽 🤶🏾 🤶🏿
🧑‍🎄	Noel	celebracion claus cuento fantasia feliz fiestas navidad santa	🧑🏻‍🎄 🧑🏼‍🎄 🧑🏽‍🎄 🧑🏾‍🎄 🧑🏿‍🎄
🦸	personaje de superhéroe	bien heroe heroina superheroina superpoder	🦸🏻 🦸🏼 🦸🏽 🦸🏾 🦸🏿
🦸‍♂️	superhéroe	bueno heroe hombre superhombre superpoder	🦸🏻‍♂️ 🦸🏼‍♂️ 🦸🏽‍♂️ 🦸🏾‍♂️ 🦸🏿‍♂️
🦸‍♀️	superheroína	bondad heroe heroina mujer superheroe superpoder	🦸🏻‍♀️ 🦸🏼‍♀️ 🦸🏽‍♀️ 🦸🏾‍♀️ 🦸🏿‍♀️
🦹	personaje de supervillano	mal superpoder supervillana villana villano	🦹🏻 🦹🏼 🦹🏽 🦹🏾 🦹🏿
🦹‍♂️	supervillano	hombre mal malvado villano	🦹🏻‍♂️ 🦹🏼‍♂️ 🦹🏽‍♂️ 🦹🏾‍♂️ 🦹🏿‍♂️
🦹‍♀️	supervillana	mal malvada mujer villana	🦹🏻‍♀️ 🦹🏼‍♀️ 🦹🏽‍♀️ 🦹🏾‍♀️ 🦹🏿‍♀️
🧙	persona maga	bruja brujo hechicera hechicero	🧙🏻 🧙🏼 🧙🏽 🧙🏾 🧙🏿
🧙‍♂️	mago	brujo hechicero	🧙🏻‍♂️ 🧙🏼‍♂️ 🧙🏽‍♂️ 🧙🏾‍♂️ 🧙🏿‍♂️
🧙‍♀️	maga	bruja hechicera	🧙🏻‍♀️ 🧙🏼‍♀️ 🧙🏽‍♀️ 🧙🏾‍♀️ 🧙🏿‍♀️
🧚	hada	campanilla oberon puck titania	🧚🏻 🧚🏼 🧚🏽 🧚🏾 🧚🏿
🧚‍♂️	hada hombre	oberon puck	🧚🏻‍♂️ 🧚🏼‍♂️ 🧚🏽‍♂️ 🧚🏾‍♂️ 🧚🏿‍♂️
🧚‍♀️	hada mujer	campanilla titania	🧚🏻‍♀️ 🧚🏼‍♀️ 🧚🏽‍♀️ 🧚🏾‍♀️ 🧚🏿‍♀️
🧛	vampiro	dracula muerto viviente	🧛🏻 🧛🏼 🧛🏽 🧛🏾 🧛🏿
🧛‍♂️	vampiro hombre	dracula muerto viviente	🧛🏻‍♂️ 🧛🏼‍♂️ 🧛🏽‍♂️ 🧛🏾‍♂️ 🧛🏿‍♂️
🧛‍♀️	vampiresa	muerta viviente	🧛🏻‍♀️ 🧛🏼‍♀️ 🧛🏽‍♀️ 🧛🏾‍♀️ 🧛🏿‍♀️
🧜	persona sirena	triton	🧜🏻 🧜🏼 🧜🏽 🧜🏾 🧜🏿
🧜‍♂️	sirena hombre	triton	🧜🏻‍♂️ 🧜🏼‍♂️ 🧜🏽‍♂️ 🧜🏾‍♂️ 🧜🏿‍♂️
🧜‍♀️	sirena		🧜🏻‍♀️ 🧜🏼‍♀️ 🧜🏽‍♀️ 🧜🏾‍♀️ 🧜🏿‍♀️
🧝	elfo	magico	🧝🏻 🧝🏼 🧝🏽 🧝🏾 🧝🏿
🧝‍♂️	elfo hombre	magico	🧝🏻‍♂️ 🧝🏼‍♂️ 🧝🏽‍♂️ 🧝🏾‍♂️ 🧝🏿‍♂️
🧝‍♀️	elfa	magico mujer	🧝🏻‍♀️ 🧝🏼‍♀️ 🧝🏽‍♀️ 🧝🏾‍♀️ 🧝🏿‍♀️
🧞	genio	lampara
🧞‍♂️	genio hombre	djinn lampara
🧞‍♀️	genio mujer	lampara
🧟	zombi	muerto viviente
🧟‍♂️	zombi hombre	caminante muerto viviente
🧟‍♀️	zombi mujer	caminante muerta viviente
🧌	trol	cuento hadas fantasia monstruo		14.0
🫈	criatura peluda	bigfoot bosque criptido gigante monstruo peludo sasquatch yeti		17.0
💆	persona recibiendo masaje	cara facial salon	💆🏻 💆🏼 💆🏽 💆🏾 💆🏿
💆‍♂️	hombre recibiendo masaje	cara facial salon	💆🏻‍♂️ 💆🏼‍♂️ 💆🏽‍♂️ 💆🏾‍♂️ 💆🏿‍♂️
💆‍♀️	mujer recibiendo masaje	cara facial salon	💆🏻‍♀️ 💆🏼‍♀️ 💆🏽‍♀️ 💆🏾‍♀️ 💆🏿‍♀️
💇	persona cortándose el pelo	belleza corte peluquero	💇🏻 💇🏼 💇🏽 💇🏾 💇🏿
💇‍♂️	hombre cortándose el pelo	belleza corte peluquero	💇🏻‍♂️ 💇🏼‍♂️ 💇🏽‍♂️ 💇🏾‍♂️ 💇🏿‍♂️
💇‍♀️	mujer cortándose el pelo	belleza corte peluquero	💇🏻‍♀️ 💇🏼‍♀️ 💇🏽‍♀️ 💇🏾‍♀️ 💇🏿‍♀️
🚶	persona caminando	andar caminar	🚶🏻 🚶🏼 🚶🏽 🚶🏾 🚶🏿
🚶‍♂️	hombre caminando	andar caminata marcha	🚶🏻‍♂️ 🚶🏼‍♂️ 🚶🏽‍♂️ 🚶🏾‍♂️ 🚶🏿‍♂️
🚶‍♀️	mujer caminando	andar caminata marcha	🚶🏻‍♀️ 🚶🏼‍♀️ 🚶🏽‍♀️ 🚶🏾‍♀️ 🚶🏿‍♀️
🚶‍➡️	persona caminando: hacia la derecha	andar caminando caminar	🚶🏻‍➡️ 🚶🏼‍➡️ 🚶🏽‍➡️ 🚶🏾‍➡️ 🚶🏿‍➡️	15.1
🚶‍♀️‍➡️	mujer caminando: hacia la derecha	andar caminata marcha caminando	🚶🏻‍♀️‍➡️ 🚶🏼‍♀️‍➡️ 🚶🏽‍♀️‍➡️ 🚶🏾‍♀️‍➡️ 🚶🏿‍♀️‍➡️	15.1
🚶‍♂️‍➡️	hombre caminando: hacia la derecha	andar caminata caminando marcha	🚶🏻‍♂️‍➡️ 🚶🏼‍♂️‍➡️ 🚶🏽‍♂️‍➡️ 🚶🏾‍♂️‍➡️ 🚶🏿‍♂️‍➡️	15.1
🧍	persona de pie	levantada levantado levantarse	🧍🏻 🧍🏼 🧍🏽 🧍🏾 🧍🏿
🧍‍♂️	hombre de pie	levantado levantarse	🧍🏻‍♂️ 🧍🏼‍♂️ 🧍🏽‍♂️ 🧍🏾‍♂️ 🧍🏿‍♂️
🧍‍♀️	mujer de pie	levantada levantarse	🧍🏻‍♀️ 🧍🏼‍♀️ 🧍🏽‍♀️ 🧍🏾‍♀️ 🧍🏿‍♀️
🧎	persona de rodillas	arrodillada arrodillado arrodillarse	🧎🏻 🧎🏼 🧎🏽 🧎🏾 🧎🏿
🧎‍♂️	hombre de rodillas	arrodillado arrodillarse	🧎🏻‍♂️ 🧎🏼‍♂️ 🧎🏽‍♂️ 🧎🏾‍♂️ 🧎🏿‍♂️
🧎‍♀️	mujer de rodillas	arrodillada arrodillarse	🧎🏻‍♀️ 🧎🏼‍♀️ 🧎🏽‍♀️ 🧎🏾‍♀️ 🧎🏿‍♀️
🧎‍➡️	persona de rodillas: hacia la derecha	arrodillada arrodillado arrodillarse rodillas	🧎🏻‍➡️ 🧎🏼‍➡️ 🧎🏽‍➡️ 🧎🏾‍➡️ 🧎🏿‍➡️	15.1
🧎‍♀️‍➡️	mujer de rodillas: hacia la derecha	arrodillada arrodillarse rodillas	🧎🏻‍♀️‍➡️ 🧎🏼‍♀️‍➡️ 🧎🏽‍♀️‍➡️ 🧎🏾‍♀️‍➡️ 🧎🏿‍♀️‍➡️	15.1
🧎‍♂️‍➡️	hombre de rodillas: hacia la derecha	arrodillado arrodillarse rodillas	🧎🏻‍♂️‍➡️ 🧎🏼‍♂️‍➡️ 🧎🏽‍♂️‍➡️ 🧎🏾‍♂️‍➡️ 🧎🏿‍♂️‍➡️	15.1
🧑‍🦯	persona con bastón	accesibilidad ciego invidente	🧑🏻‍🦯 🧑🏼‍🦯 🧑🏽‍🦯 🧑🏾‍🦯 🧑🏿‍🦯
🧑‍🦯‍➡️	persona con bastón: hacia la derecha	accesibilidad ciego invidente baston	🧑🏻‍🦯‍➡️ 🧑🏼‍🦯‍➡️ 🧑🏽‍🦯‍➡️ 🧑🏾‍🦯‍➡️ 🧑🏿‍🦯‍➡️	15.1
👨‍🦯	hombre con bastón	accesibilidad ciego invidente	👨🏻‍🦯 👨🏼‍🦯 👨🏽‍🦯 👨🏾‍🦯 👨🏿‍🦯
👨‍🦯‍➡️	hombre con bastón: hacia la derecha	accesibilidad baston ciego invidente	👨🏻‍🦯‍➡️ 👨🏼‍🦯‍➡️ 👨🏽‍🦯‍➡️ 👨🏾‍🦯‍➡️ 👨🏿‍🦯‍➡️	15.1
👩‍🦯	mujer con bastón	accesibilidad ciega invidente	👩🏻‍🦯 👩🏼‍🦯 👩🏽‍🦯 👩🏾‍🦯 👩🏿‍🦯
👩‍🦯‍➡️	mujer con bastón: hacia la derecha	accesibilidad baston ciega invidente	👩🏻‍🦯‍➡️ 👩🏼‍🦯‍➡️ 👩🏽‍🦯‍➡️ 👩🏾‍🦯‍➡️ 👩🏿‍🦯‍➡️	15.1
🧑‍🦼	persona en silla de ruedas eléctrica	accesibilidad	🧑🏻‍🦼 🧑🏼‍🦼 🧑🏽‍🦼 🧑🏾‍🦼 🧑🏿‍🦼
🧑‍🦼‍➡️	persona en silla de ruedas eléctrica: hacia la derecha	accesibilidad electrica	🧑🏻‍🦼‍➡️ 🧑🏼‍🦼‍➡️ 🧑🏽‍🦼‍➡️ 🧑🏾‍🦼‍➡️ 🧑🏿‍🦼‍➡️	15.1
👨‍🦼	hombre en silla de ruedas eléctrica	accesibilidad	👨🏻‍🦼 👨🏼‍🦼 👨🏽‍🦼 👨🏾‍🦼 👨🏿‍🦼
👨‍🦼‍➡️	hombre en silla de ruedas eléctrica: hacia la derecha	accesibilidad electrica	👨🏻‍🦼‍➡️ 👨🏼‍🦼‍➡️ 👨🏽‍🦼‍➡️ 👨🏾‍🦼‍➡️ 👨🏿‍🦼‍➡️	15.1
👩‍🦼	mujer en silla de ruedas eléctrica	accesibilidad	👩🏻‍🦼 👩🏼‍🦼 👩🏽‍🦼 👩🏾‍🦼 👩🏿‍🦼
👩‍🦼‍➡️	mujer en silla de ruedas eléctrica: hacia la derecha	accesibilidad electrica	👩🏻‍🦼‍➡️ 👩🏼‍🦼‍➡️ 👩🏽‍🦼‍➡️ 👩🏾‍🦼‍➡️ 👩🏿‍🦼‍➡️	15.1
🧑‍🦽	persona en silla de ruedas manual	accesibilidad	🧑🏻‍🦽 🧑🏼‍🦽 🧑🏽‍🦽 🧑🏾‍🦽 🧑🏿‍🦽
🧑‍🦽‍➡️	persona en silla de ruedas manual: hacia la derecha	accesibilidad manual	🧑🏻‍🦽‍➡️ 🧑🏼‍🦽‍➡️ 🧑🏽‍🦽‍➡️ 🧑🏾‍🦽‍➡️ 🧑🏿‍🦽‍➡️	15.1
👨‍🦽	hombre en silla de ruedas manual	accesibilidad	👨🏻‍🦽 👨🏼‍🦽 👨🏽‍🦽 👨🏾‍🦽 👨🏿‍🦽
👨‍🦽‍➡️	hombre en silla de ruedas manual: hacia la derecha	accesibilidad manual	👨🏻‍🦽‍➡️ 👨🏼‍🦽‍➡️ 👨🏽‍🦽‍➡️ 👨🏾‍🦽‍➡️ 👨🏿‍🦽‍➡️	15.1
👩‍🦽	mujer en silla de ruedas manual	accesibilidad	👩🏻‍🦽 👩🏼‍🦽 👩🏽‍🦽 👩🏾‍🦽 👩🏿‍🦽
👩‍🦽‍➡️	mujer en silla de ruedas manual: hacia la derecha	accesibilidad manual	👩🏻‍🦽‍➡️ 👩🏼‍🦽‍➡️ 👩🏽‍🦽‍➡️ 👩🏾‍🦽‍➡️ 👩🏿‍🦽‍➡️	15.1
🏃	persona corriendo	carrera deporte maraton	🏃🏻 🏃🏼 🏃🏽 🏃🏾 🏃🏿
🏃‍♂️	hombre corriendo	carrera correr maraton	🏃🏻‍♂️ 🏃🏼‍♂️ 🏃🏽‍♂️ 🏃🏾‍♂️ 🏃🏿‍♂️
🏃‍♀️	mujer corriendo	carrera correr maraton	🏃🏻‍♀️ 🏃🏼‍♀️ 🏃🏽‍♀️ 🏃🏾‍♀️ 🏃🏿‍♀️
🏃‍➡️	persona corriendo: hacia la derecha	carrera deporte maraton corriendo	🏃🏻‍➡️ 🏃🏼‍➡️ 🏃🏽‍➡️ 🏃🏾‍➡️ 🏃🏿‍➡️	15.1
🏃‍♀️‍➡️	mujer corriendo: hacia la derecha	carrera correr maraton corriendo	🏃🏻‍♀️‍➡️ 🏃🏼‍♀️‍➡️ 🏃🏽‍♀️‍➡️ 🏃🏾‍♀️‍➡️ 🏃🏿‍♀️‍➡️	15.1
🏃‍♂️‍➡️	hombre corriendo: hacia la derecha	carrera correr corriendo maraton	🏃🏻‍♂️‍➡️ 🏃🏼‍♂️‍➡️ 🏃🏽‍♂️‍➡️ 🏃🏾‍♂️‍➡️ 🏃🏿‍♂️‍➡️	15.1
🧑‍🩰	bailarina de ballet	bailarin	🧑🏻‍🩰 🧑🏼‍🩰 🧑🏽‍🩰 🧑🏾‍🩰 🧑🏿‍🩰	17.0
💃	mujer bailando	bailar	💃🏻 💃🏼 💃🏽 💃🏾 💃🏿
🕺	hombre bailando	bailar	🕺🏻 🕺🏼 🕺🏽 🕺🏾 🕺🏿
🕴️	persona trajeada levitando	levitar negocios traje	🕴🏻 🕴🏼 🕴🏽 🕴🏾 🕴🏿
👯	personas con orejas de conejo	bailar fiesta	👯🏻 👯🏼 👯🏽 👯🏾 👯🏿 🧑🏻‍🐰‍🧑🏼 🧑🏻‍🐰‍🧑🏽 🧑🏻‍🐰‍🧑🏾 🧑🏻‍🐰‍🧑🏿 🧑🏼‍🐰‍🧑🏻 🧑🏼‍🐰‍🧑🏽 🧑🏼‍🐰‍🧑🏾 🧑🏼‍🐰‍🧑🏿 🧑🏽‍🐰‍🧑🏻 🧑🏽‍🐰‍🧑🏼 🧑🏽‍🐰‍🧑🏾 🧑🏽‍🐰‍🧑🏿 🧑🏾‍🐰‍🧑🏻 🧑🏾‍🐰‍🧑🏼 🧑🏾‍🐰‍🧑🏽 🧑🏾‍🐰‍🧑🏿 🧑🏿‍🐰‍🧑🏻 🧑🏿‍🐰‍🧑🏼 🧑🏿‍🐰‍🧑🏽 🧑🏿‍🐰‍🧑🏾
👯‍♂️	hombres con orejas de conejo	bailar fiesta hombre	👯🏻‍♂️ 👯🏼‍♂️ 👯🏽‍♂️ 👯🏾‍♂️ 👯🏿‍♂️ 👨🏻‍🐰‍👨🏼 👨🏻‍🐰‍👨🏽 👨🏻‍🐰‍👨🏾 👨🏻‍🐰‍👨🏿 👨🏼‍🐰‍👨🏻 👨🏼‍🐰‍👨🏽 👨🏼‍🐰‍👨🏾 👨🏼‍🐰‍👨🏿 👨🏽‍🐰‍👨🏻 👨🏽‍🐰‍👨🏼 👨🏽‍🐰‍👨🏾 👨🏽‍🐰‍👨🏿 👨🏾‍🐰‍👨🏻 👨🏾‍🐰‍👨🏼 👨🏾‍🐰‍👨🏽 👨🏾‍🐰‍👨🏿 👨🏿‍🐰‍👨🏻 👨🏿‍🐰‍👨🏼 👨🏿‍🐰‍👨🏽 👨🏿‍🐰‍👨🏾
👯‍♀️	mujeres con orejas de conejo	bailar fiesta mujer	👯🏻‍♀️ 👯🏼‍♀️ 👯🏽‍♀️ 👯🏾‍♀️ 👯🏿‍♀️ 👩🏻‍🐰‍👩🏼 👩🏻‍🐰‍👩🏽 👩🏻‍🐰‍👩🏾 👩🏻‍🐰‍👩🏿 👩🏼‍🐰‍👩🏻 👩🏼‍🐰‍👩🏽 👩🏼‍🐰‍👩🏾 👩🏼‍🐰‍👩🏿 👩🏽‍🐰‍👩🏻 👩🏽‍🐰‍👩🏼 👩🏽‍🐰‍👩🏾 👩🏽‍🐰‍👩🏿 👩🏾‍🐰‍👩🏻 👩🏾‍🐰‍👩🏼 👩🏾‍🐰‍👩🏽 👩🏾‍🐰‍👩🏿 👩🏿‍🐰‍👩🏻 👩🏿‍🐰‍👩🏼 👩🏿‍🐰‍👩🏽 👩🏿‍🐰‍👩🏾
🧖	persona en una sauna	vapor	🧖🏻 🧖🏼 🧖🏽 🧖🏾 🧖🏿
🧖‍♂️	hombre en una sauna	vapor	🧖🏻‍♂️ 🧖🏼‍♂️ 🧖🏽‍♂️ 🧖🏾‍♂️ 🧖🏿‍♂️
🧖‍♀️	mujer en una sauna	vapor	🧖🏻‍♀️ 🧖🏼‍♀️ 🧖🏽‍♀️ 🧖🏾‍♀️ 🧖🏿‍♀️
🧗	persona escalando	alpinista escalador	🧗🏻 🧗🏼 🧗🏽 🧗🏾 🧗🏿
🧗‍♂️	hombre escalando	alpinista escalador	🧗🏻‍♂️ 🧗🏼‍♂️ 🧗🏽‍♂️ 🧗🏾‍♂️ 🧗🏿‍♂️
🧗‍♀️	mujer escalando	alpinista escaladora	🧗🏻‍♀️ 🧗🏼‍♀️ 🧗🏽‍♀️ 🧗🏾‍♀️ 🧗🏿‍♀️
🤺	persona haciendo esgrima	esgrimista espada
🏇	carrera de caballos	caballo carreras jinete	🏇🏻 🏇🏼 🏇🏽 🏇🏾 🏇🏿
⛷️	persona esquiando	esqui esquiador nieve
🏂	practicante de snowboard	nieve	🏂🏻 🏂🏼 🏂🏽 🏂🏾 🏂🏿
🏌️	persona jugando al golf	golfista pelota	🏌🏻 🏌🏼 🏌🏽 🏌🏾 🏌🏿
🏌️‍♂️	hombre jugando al golf	jugador	🏌🏻‍♂️ 🏌🏼‍♂️ 🏌🏽‍♂️ 🏌🏾‍♂️ 🏌🏿‍♂️
🏌️‍♀️	mujer jugando al golf	jugadora	🏌🏻‍♀️ 🏌🏼‍♀️ 🏌🏽‍♀️ 🏌🏾‍♀️ 🏌🏿‍♀️
🏄	persona haciendo surf	surfear	🏄🏻 🏄🏼 🏄🏽 🏄🏾 🏄🏿
🏄‍♂️	hombre haciendo surf	surfero surfista	🏄🏻‍♂️ 🏄🏼‍♂️ 🏄🏽‍♂️ 🏄🏾‍♂️ 🏄🏿‍♂️
🏄‍♀️	mujer haciendo surf	surfera surfista	🏄🏻‍♀️ 🏄🏼‍♀️ 🏄🏽‍♀️ 🏄🏾‍♀️ 🏄🏿‍♀️
🚣	persona remando en un bote	barca remo	🚣🏻 🚣🏼 🚣🏽 🚣🏾 🚣🏿
🚣‍♂️	hombre remando en un bote	barca remo	🚣🏻‍♂️ 🚣🏼‍♂️ 🚣🏽‍♂️ 🚣🏾‍♂️ 🚣🏿‍♂️
🚣‍♀️	mujer remando en un bote	barca remo	🚣🏻‍♀️ 🚣🏼‍♀️ 🚣🏽‍♀️ 🚣🏾‍♀️ 🚣🏿‍♀️
🏊	persona nadando	nadar natacion	🏊🏻 🏊🏼 🏊🏽 🏊🏾 🏊🏿
🏊‍♂️	hombre nadando	nadar	🏊🏻‍♂️ 🏊🏼‍♂️ 🏊🏽‍♂️ 🏊🏾‍♂️ 🏊🏿‍♂️
🏊‍♀️	mujer nadando	nadar	🏊🏻‍♀️ 🏊🏼‍♀️ 🏊🏽‍♀️ 🏊🏾‍♀️ 🏊🏿‍♀️
⛹️	persona botando un balón	botar pelota	⛹🏻 ⛹🏼 ⛹🏽 ⛹🏾 ⛹🏿
⛹️‍♂️	hombre botando un balón	botar pelota	⛹🏻‍♂️ ⛹🏼‍♂️ ⛹🏽‍♂️ ⛹🏾‍♂️ ⛹🏿‍♂️
⛹️‍♀️	mujer botando un balón	botar pelota	⛹🏻‍♀️ ⛹🏼‍♀️ ⛹🏽‍♀️ ⛹🏾‍♀️ ⛹🏿‍♀️
🏋️	persona levantando pesas	halterofilia levantador peso	🏋🏻 🏋🏼 🏋🏽 🏋🏾 🏋🏿
🏋️‍♂️	hombre levantando pesas	halterofilia levantador	🏋🏻‍♂️ 🏋🏼‍♂️ 🏋🏽‍♂️ 🏋🏾‍♂️ 🏋🏿‍♂️
🏋️‍♀️	mujer levantando pesas	halterofilia levantadora	🏋🏻‍♀️ 🏋🏼‍♀️ 🏋🏽‍♀️ 🏋🏾‍♀️ 🏋🏿‍♀️
🚴	persona en bicicleta	ciclismo ciclista	🚴🏻 🚴🏼 🚴🏽 🚴🏾 🚴🏿
🚴‍♂️	hombre en bicicleta	ciclismo ciclista	🚴🏻‍♂️ 🚴🏼‍♂️ 🚴🏽‍♂️ 🚴🏾‍♂️ 🚴🏿‍♂️
🚴‍♀️	mujer en bicicleta	ciclismo ciclista	🚴🏻‍♀️ 🚴🏼‍♀️ 🚴🏽‍♀️ 🚴🏾‍♀️ 🚴🏿‍♀️
🚵	persona en bicicleta de montaña	ciclista mountain bike	🚵🏻 🚵🏼 🚵🏽 🚵🏾 🚵🏿
🚵‍♂️	hombre en bicicleta de montaña	ciclista mountain bike	🚵🏻‍♂️ 🚵🏼‍♂️ 🚵🏽‍♂️ 🚵🏾‍♂️ 🚵🏿‍♂️
🚵‍♀️	mujer en bicicleta de montaña	ciclista mountain bike	🚵🏻‍♀️ 🚵🏼‍♀️ 🚵🏽‍♀️ 🚵🏾‍♀️ 🚵🏿‍♀️
🤸	persona haciendo voltereta lateral	acrobacia gimnasia pirueta rueda	🤸🏻 🤸🏼 🤸🏽 🤸🏾 🤸🏿
🤸‍♂️	hombre dando una voltereta lateral	deporte gimnasia rueda	🤸🏻‍♂️ 🤸🏼‍♂️ 🤸🏽‍♂️ 🤸🏾‍♂️ 🤸🏿‍♂️
🤸‍♀️	mujer dando una voltereta lateral	deporte gimnasia rueda	🤸🏻‍♀️ 🤸🏼‍♀️ 🤸🏽‍♀️ 🤸🏾‍♀️ 🤸🏿‍♀️
🤼	personas luchando	lucha luchador	🤼🏻 🤼🏼 🤼🏽 🤼🏾 🤼🏿 🧑🏻‍🫯‍🧑🏼 🧑🏻‍🫯‍🧑🏽 🧑🏻‍🫯‍🧑🏾 🧑🏻‍🫯‍🧑🏿 🧑🏼‍🫯‍🧑🏻 🧑🏼‍🫯‍🧑🏽 🧑🏼‍🫯‍🧑🏾 🧑🏼‍🫯‍🧑🏿 🧑🏽‍🫯‍🧑🏻 🧑🏽‍🫯‍🧑🏼 🧑🏽‍🫯‍🧑🏾 🧑🏽‍🫯‍🧑🏿 🧑🏾‍🫯‍🧑🏻 🧑🏾‍🫯‍🧑🏼 🧑🏾‍🫯‍🧑🏽 🧑🏾‍🫯‍🧑🏿 🧑🏿‍🫯‍🧑🏻 🧑🏿‍🫯‍🧑🏼 🧑🏿‍🫯‍🧑🏽 🧑🏿‍🫯‍🧑🏾
🤼‍♂️	hombres luchando	deporte hombre lucha luchador	🤼🏻‍♂️ 🤼🏼‍♂️ 🤼🏽‍♂️ 🤼🏾‍♂️ 🤼🏿‍♂️ 👨🏻‍🫯‍👨🏼 👨🏻‍🫯‍👨🏽 👨🏻‍🫯‍👨🏾 👨🏻‍🫯‍👨🏿 👨🏼‍🫯‍👨🏻 👨🏼‍🫯‍👨🏽 👨🏼‍🫯‍👨🏾 👨🏼‍🫯‍👨🏿 👨🏽‍🫯‍👨🏻 👨🏽‍🫯‍👨🏼 👨🏽‍🫯‍👨🏾 👨🏽‍🫯‍👨🏿 👨🏾‍🫯‍👨🏻 👨🏾‍🫯‍👨🏼 👨🏾‍🫯‍👨🏽 👨🏾‍🫯‍👨🏿 👨🏿‍🫯‍👨🏻 👨🏿‍🫯‍👨🏼 👨🏿‍🫯‍👨🏽 👨🏿‍🫯‍👨🏾
🤼‍♀️	mujeres luchando	deporte lucha luchadora mujer	🤼🏻‍♀️ 🤼🏼‍♀️ 🤼🏽‍♀️ 🤼🏾‍♀️ 🤼🏿‍♀️ 👩🏻‍🫯‍👩🏼 👩🏻‍🫯‍👩🏽 👩🏻‍🫯‍👩🏾 👩🏻‍🫯‍👩🏿 👩🏼‍🫯‍👩🏻 👩🏼‍🫯‍👩🏽 👩🏼‍🫯‍👩🏾 👩🏼‍🫯‍👩🏿 👩🏽‍🫯‍👩🏻 👩🏽‍🫯‍👩🏼 👩🏽‍🫯‍👩🏾 👩🏽‍🫯‍👩🏿 👩🏾‍🫯‍👩🏻 👩🏾‍🫯‍👩🏼 👩🏾‍🫯‍👩🏽 👩🏾‍🫯‍👩🏿 👩🏿‍🫯‍👩🏻 👩🏿‍🫯‍👩🏼 👩🏿‍🫯‍👩🏽 👩🏿‍🫯‍👩🏾
🤽	persona jugando al waterpolo	waterpolista	🤽🏻 🤽🏼 🤽🏽 🤽🏾 🤽🏿
🤽‍♂️	hombre jugando al waterpolo	agua deporte waterpolista	🤽🏻‍♂️ 🤽🏼‍♂️ 🤽🏽‍♂️ 🤽🏾‍♂️ 🤽🏿‍♂️
🤽‍♀️	mujer jugando al waterpolo	agua deporte waterpolista	🤽🏻‍♀️ 🤽🏼‍♀️ 🤽🏽‍♀️ 🤽🏾‍♀️ 🤽🏿‍♀️
🤾	persona jugando al balonmano	balonmanista	🤾🏻 🤾🏼 🤾🏽 🤾🏾 🤾🏿
🤾‍♂️	hombre jugando al balonmano	balonmanista deporte	🤾🏻‍♂️ 🤾🏼‍♂️ 🤾🏽‍♂️ 🤾🏾‍♂️ 🤾🏿‍♂️
🤾‍♀️	mujer jugando al balonmano	balonmanista deporte	🤾🏻‍♀️ 🤾🏼‍♀️ 🤾🏽‍♀️ 🤾🏾‍♀️ 🤾🏿‍♀️
🤹	persona haciendo malabares	equilibrio malabarismo malabarista	🤹🏻 🤹🏼 🤹🏽 🤹🏾 🤹🏿
🤹‍♂️	hombre haciendo malabares	malabarismo malabarista	🤹🏻‍♂️ 🤹🏼‍♂️ 🤹🏽‍♂️ 🤹🏾‍♂️ 🤹🏿‍♂️
🤹‍♀️	mujer haciendo malabares	malabarismo malabarista	🤹🏻‍♀️ 🤹🏼‍♀️ 🤹🏽‍♀️ 🤹🏾‍♀️ 🤹🏿‍♀️
🧘	persona en posición de loto	meditacion yoga	🧘🏻 🧘🏼 🧘🏽 🧘🏾 🧘🏿
🧘‍♂️	hombre en posición de loto	meditacion yoga	🧘🏻‍♂️ 🧘🏼‍♂️ 🧘🏽‍♂️ 🧘🏾‍♂️ 🧘🏿‍♂️
🧘‍♀️	mujer en posición de loto	meditacion yoga	🧘🏻‍♀️ 🧘🏼‍♀️ 🧘🏽‍♀️ 🧘🏾‍♀️ 🧘🏿‍♀️
🛀	persona en la bañera	bano	🛀🏻 🛀🏼 🛀🏽 🛀🏾 🛀🏿
🛌	persona en la cama	dormir hotel	🛌🏻 🛌🏼 🛌🏽 🛌🏾 🛌🏿
🧑‍🤝‍🧑	dos personas de la mano	pareja persona	🧑🏻‍🤝‍🧑🏻 🧑🏻‍🤝‍🧑🏼 🧑🏻‍🤝‍🧑🏽 🧑🏻‍🤝‍🧑🏾 🧑🏻‍🤝‍🧑🏿 🧑🏼‍🤝‍🧑🏻 🧑🏼‍🤝‍🧑🏼 🧑🏼‍🤝‍🧑🏽 🧑🏼‍🤝‍🧑🏾 🧑🏼‍🤝‍🧑🏿 🧑🏽‍🤝‍🧑🏻 🧑🏽‍🤝‍🧑🏼 🧑🏽‍🤝‍🧑🏽 🧑🏽‍🤝‍🧑🏾 🧑🏽‍🤝‍🧑🏿 🧑🏾‍🤝‍🧑🏻 🧑🏾‍🤝‍🧑🏼 🧑🏾‍🤝‍🧑🏽 🧑🏾‍🤝‍🧑🏾 🧑🏾‍🤝‍🧑🏿 🧑🏿‍🤝‍🧑🏻 🧑🏿‍🤝‍🧑🏼 🧑🏿‍🤝‍🧑🏽 🧑🏿‍🤝‍🧑🏾 🧑🏿‍🤝‍🧑🏿
👭	mujeres de la mano	lesbianas novias pareja	👭🏻 👩🏻‍🤝‍👩🏼 👩🏻‍🤝‍👩🏽 👩🏻‍🤝‍👩🏾 👩🏻‍🤝‍👩🏿 👩🏼‍🤝‍👩🏻 👭🏼 👩🏼‍🤝‍👩🏽 👩🏼‍🤝‍👩🏾 👩🏼‍🤝‍👩🏿 👩🏽‍🤝‍👩🏻 👩🏽‍🤝‍👩🏼 👭🏽 👩🏽‍🤝‍👩🏾 👩🏽‍🤝‍👩🏿 👩🏾‍🤝‍👩🏻 👩🏾‍🤝‍👩🏼 👩🏾‍🤝‍👩🏽 👭🏾 👩🏾‍🤝‍👩🏿 👩🏿‍🤝‍👩🏻 👩🏿‍🤝‍👩🏼 👩🏿‍🤝‍👩🏽 👩🏿‍🤝‍👩🏾 👭🏿
👫	mujer y hombre de la mano	novios pareja	👫🏻 👩🏻‍🤝‍👨🏼 👩🏻‍🤝‍👨🏽 👩🏻‍🤝‍👨🏾 👩🏻‍🤝‍👨🏿 👩🏼‍🤝‍👨🏻 👫🏼 👩🏼‍🤝‍👨🏽 👩🏼‍🤝‍👨🏾 👩🏼‍🤝‍👨🏿 👩🏽‍🤝‍👨🏻 👩🏽‍🤝‍👨🏼 👫🏽 👩🏽‍🤝‍👨🏾 👩🏽‍🤝‍👨🏿 👩🏾‍🤝‍👨🏻 👩🏾‍🤝‍👨🏼 👩🏾‍🤝‍👨🏽 👫🏾 👩🏾‍🤝‍👨🏿 👩🏿‍🤝‍👨🏻 👩🏿‍🤝‍👨🏼 👩🏿‍🤝‍👨🏽 👩🏿‍🤝‍👨🏾 👫🏿
👬	hombres de la mano	gays novios pareja	👬🏻 👨🏻‍🤝‍👨🏼 👨🏻‍🤝‍👨🏽 👨🏻‍🤝‍👨🏾 👨🏻‍🤝‍👨🏿 👨🏼‍🤝‍👨🏻 👬🏼 👨🏼‍🤝‍👨🏽 👨🏼‍🤝‍👨🏾 👨🏼‍🤝‍👨🏿 👨🏽‍🤝‍👨🏻 👨🏽‍🤝‍👨🏼 👬🏽 👨🏽‍🤝‍👨🏾 👨🏽‍🤝‍👨🏿 👨🏾‍🤝‍👨🏻 👨🏾‍🤝‍👨🏼 👨🏾‍🤝‍👨🏽 👬🏾 👨🏾‍🤝‍👨🏿 👨🏿‍🤝‍👨🏻 👨🏿‍🤝‍👨🏼 👨🏿‍🤝‍👨🏽 👨🏿‍🤝‍👨🏾 👬🏿
💏	beso	personas romance	💏🏻 💏🏼 💏🏽 💏🏾 💏🏿 🧑🏻‍❤️‍💋‍🧑🏼 🧑🏻‍❤️‍💋‍🧑🏽 🧑🏻‍❤️‍💋‍🧑🏾 🧑🏻‍❤️‍💋‍🧑🏿 🧑🏼‍❤️‍💋‍🧑🏻 🧑🏼‍❤️‍💋‍🧑🏽 🧑🏼‍❤️‍💋‍🧑🏾 🧑🏼‍❤️‍💋‍🧑🏿 🧑🏽‍❤️‍💋‍🧑🏻 🧑🏽‍❤️‍💋‍🧑🏼 🧑🏽‍❤️‍💋‍🧑🏾 🧑🏽‍❤️‍💋‍🧑🏿 🧑🏾‍❤️‍💋‍🧑🏻 🧑🏾‍❤️‍💋‍🧑🏼 🧑🏾‍❤️‍💋‍🧑🏽 🧑🏾‍❤️‍💋‍🧑🏿 🧑🏿‍❤️‍💋‍🧑🏻 🧑🏿‍❤️‍💋‍🧑🏼 🧑🏿‍❤️‍💋‍🧑🏽 🧑🏿‍❤️‍💋‍🧑🏾
👩‍❤️‍💋‍👨	beso: mujer y hombre	beso personas romance	👩🏻‍❤️‍💋‍👨🏻 👩🏻‍❤️‍💋‍👨🏼 👩🏻‍❤️‍💋‍👨🏽 👩🏻‍❤️‍💋‍👨🏾 👩🏻‍❤️‍💋‍👨🏿 👩🏼‍❤️‍💋‍👨🏻 👩🏼‍❤️‍💋‍👨🏼 👩🏼‍❤️‍💋‍👨🏽 👩🏼‍❤️‍💋‍👨🏾 👩🏼‍❤️‍💋‍👨🏿 👩🏽‍❤️‍💋‍👨🏻 👩🏽‍❤️‍💋‍👨🏼 👩🏽‍❤️‍💋‍👨🏽 👩🏽‍❤️‍💋‍👨🏾 👩🏽‍❤️‍💋‍👨🏿 👩🏾‍❤️‍💋‍👨🏻 👩🏾‍❤️‍💋‍👨🏼 👩🏾‍❤️‍💋‍👨🏽 👩🏾‍❤️‍💋‍👨🏾 👩🏾‍❤️‍💋‍👨🏿 👩🏿‍❤️‍💋‍👨🏻 👩🏿‍❤️‍💋‍👨🏼 👩🏿‍❤️‍💋‍👨🏽 👩🏿‍❤️‍💋‍👨🏾 👩🏿‍❤️‍💋‍👨🏿
👨‍❤️‍💋‍👨	beso: hombre y hombre	beso personas romance	👨🏻‍❤️‍💋‍👨🏻 👨🏻‍❤️‍💋‍👨🏼 👨🏻‍❤️‍💋‍👨🏽 👨🏻‍❤️‍💋‍👨🏾 👨🏻‍❤️‍💋‍👨🏿 👨🏼‍❤️‍💋‍👨🏻 👨🏼‍❤️‍💋‍👨🏼 👨🏼‍❤️‍💋‍👨🏽 👨🏼‍❤️‍💋‍👨🏾 👨🏼‍❤️‍💋‍👨🏿 👨🏽‍❤️‍💋‍👨🏻 👨🏽‍❤️‍💋‍👨🏼 👨🏽‍❤️‍💋‍👨🏽 👨🏽‍❤️‍💋‍👨🏾 👨🏽‍❤️‍💋‍👨🏿 👨🏾‍❤️‍💋‍👨🏻 👨🏾‍❤️‍💋‍👨🏼 👨🏾‍❤️‍💋‍👨🏽 👨🏾‍❤️‍💋‍👨🏾 👨🏾‍❤️‍💋‍👨🏿 👨🏿‍❤️‍💋‍👨🏻 👨🏿‍❤️‍💋‍👨🏼 👨🏿‍❤️‍💋‍👨🏽 👨🏿‍❤️‍💋‍👨🏾 👨🏿‍❤️‍💋‍👨🏿
👩‍❤️‍💋‍👩	beso: mujer y mujer	beso personas romance	👩🏻‍❤️‍💋‍👩🏻 👩🏻‍❤️‍💋‍👩🏼 👩🏻‍❤️‍💋‍👩🏽 👩🏻‍❤️‍💋‍👩🏾 👩🏻‍❤️‍💋‍👩🏿 👩🏼‍❤️‍💋‍👩🏻 👩🏼‍❤️‍💋‍👩🏼 👩🏼‍❤️‍💋‍👩🏽 👩🏼‍❤️‍💋‍👩🏾 👩🏼‍❤️‍💋‍👩🏿 👩🏽‍❤️‍💋‍👩🏻 👩🏽‍❤️‍💋‍👩🏼 👩🏽‍❤️‍💋‍👩🏽 👩🏽‍❤️‍💋‍👩🏾 👩🏽‍❤️‍💋‍👩🏿 👩🏾‍❤️‍💋‍👩🏻 👩🏾‍❤️‍💋‍👩🏼 👩🏾‍❤️‍💋‍👩🏽 👩🏾‍❤️‍💋‍👩🏾 👩🏾‍❤️‍💋‍👩🏿 👩🏿‍❤️‍💋‍👩🏻 👩🏿‍❤️‍💋‍👩🏼 👩🏿‍❤️‍💋‍👩🏽 👩🏿‍❤️‍💋‍👩🏾 👩🏿‍❤️‍💋‍👩🏿
💑	pareja enamorada	amor personas enamoradas	💑🏻 💑🏼 💑🏽 💑🏾 💑🏿 🧑🏻‍❤️‍🧑🏼 🧑🏻‍❤️‍🧑🏽 🧑🏻‍❤️‍🧑🏾 🧑🏻‍❤️‍🧑🏿 🧑🏼‍❤️‍🧑🏻 🧑🏼‍❤️‍🧑🏽 🧑🏼‍❤️‍🧑🏾 🧑🏼‍❤️‍🧑🏿 🧑🏽‍❤️‍🧑🏻 🧑🏽‍❤️‍🧑🏼 🧑🏽‍❤️‍🧑🏾 🧑🏽‍❤️‍🧑🏿 🧑🏾‍❤️‍🧑🏻 🧑🏾‍❤️‍🧑🏼 🧑🏾‍❤️‍🧑🏽 🧑🏾‍❤️‍🧑🏿 🧑🏿‍❤️‍🧑🏻 🧑🏿‍❤️‍🧑🏼 🧑🏿‍❤️‍🧑🏽 🧑🏿‍❤️‍🧑🏾
👩‍❤️‍👨	pareja enamorada: mujer y hombre	amor enamorada personas enamoradas	👩🏻‍❤️‍👨🏻 👩🏻‍❤️‍👨🏼 👩🏻‍❤️‍👨🏽 👩🏻‍❤️‍👨🏾 👩🏻‍❤️‍👨🏿 👩🏼‍❤️‍👨🏻 👩🏼‍❤️‍👨🏼 👩🏼‍❤️‍👨🏽 👩🏼‍❤️‍👨🏾 👩🏼‍❤️‍👨🏿 👩🏽‍❤️‍👨🏻 👩🏽‍❤️‍👨🏼 👩🏽‍❤️‍👨🏽 👩🏽‍❤️‍👨🏾 👩🏽‍❤️‍👨🏿 👩🏾‍❤️‍👨🏻 👩🏾‍❤️‍👨🏼 👩🏾‍❤️‍👨🏽 👩🏾‍❤️‍👨🏾 👩🏾‍❤️‍👨🏿 👩🏿‍❤️‍👨🏻 👩🏿‍❤️‍👨🏼 👩🏿‍❤️‍👨🏽 👩🏿‍❤️‍👨🏾 👩🏿‍❤️‍👨🏿
👨‍❤️‍👨	pareja enamorada: hombre y hombre	amor enamorada personas enamoradas	👨🏻‍❤️‍👨🏻 👨🏻‍❤️‍👨🏼 👨🏻‍❤️‍👨🏽 👨🏻‍❤️‍👨🏾 👨🏻‍❤️‍👨🏿 👨🏼‍❤️‍👨🏻 👨🏼‍❤️‍👨🏼 👨🏼‍❤️‍👨🏽 👨🏼‍❤️‍👨🏾 👨🏼‍❤️‍👨🏿 👨🏽‍❤️‍👨🏻 👨🏽‍❤️‍👨🏼 👨🏽‍❤️‍👨🏽 👨🏽‍❤️‍👨🏾 👨🏽‍❤️‍👨🏿 👨🏾‍❤️‍👨🏻 👨🏾‍❤️‍👨🏼 👨🏾‍❤️‍👨🏽 👨🏾‍❤️‍👨🏾 👨🏾‍❤️‍👨🏿 👨🏿‍❤️‍👨🏻 👨🏿‍❤️‍👨🏼 👨🏿‍❤️‍👨🏽 👨🏿‍❤️‍👨🏾 👨🏿‍❤️‍👨🏿
👩‍❤️‍👩	pareja enamorada: mujer y mujer	amor enamorada personas enamoradas	👩🏻‍❤️‍👩🏻 👩🏻‍❤️‍👩🏼 👩🏻‍❤️‍👩🏽 👩🏻‍❤️‍👩🏾 👩🏻‍❤️‍👩🏿 👩🏼‍❤️‍👩🏻 👩🏼‍❤️‍👩🏼 👩🏼‍❤️‍👩🏽 👩🏼‍❤️‍👩🏾 👩🏼‍❤️‍👩🏿 👩🏽‍❤️‍👩🏻 👩🏽‍❤️‍👩🏼 👩🏽‍❤️‍👩🏽 👩🏽‍❤️‍👩🏾 👩🏽‍❤️‍👩🏿 👩🏾‍❤️‍👩🏻 👩🏾‍❤️‍👩🏼 👩🏾‍❤️‍👩🏽 👩🏾‍❤️‍👩🏾 👩🏾‍❤️‍👩🏿 👩🏿‍❤️‍👩🏻 👩🏿‍❤️‍👩🏼 👩🏿‍❤️‍👩🏽 👩🏿‍❤️‍👩🏾 👩🏿‍❤️‍👩🏿
👨‍👩‍👦	familia: hombre, mujer, niño	familia hombre mujer
👨‍👩‍👧	familia: hombre, mujer, niña	familia hombre mujer
👨‍👩‍👧‍👦	familia: hombre, mujer, niña, niño	familia hombre mujer nina
👨‍👩‍👦‍👦	familia: hombre, mujer, niño, niño	familia hombre mujer
👨‍👩‍👧‍👧	familia: hombre, mujer, niña, niña	familia hombre mujer
👨‍👨‍👦	familia: hombre, hombre, niño	familia hombre
👨‍👨‍👧	familia: hombre, hombre, niña	familia hombre
👨‍👨‍👧‍👦	familia: hombre, hombre, niña, niño	familia hombre nina
👨‍👨‍👦‍👦	familia: hombre, hombre, niño, niño	familia hombre
👨‍👨‍👧‍👧	familia: hombre, hombre, niña, niña	familia hombre
👩‍👩‍👦	familia: mujer, mujer, niño	familia mujer
👩‍👩‍👧	familia: mujer, mujer, niña	familia mujer
👩‍👩‍👧‍👦	familia: mujer, mujer, niña, niño	familia mujer nina
👩‍👩‍👦‍👦	familia: mujer, mujer, niño, niño	familia mujer
👩‍👩‍👧‍👧	familia: mujer, mujer, niña, niña	familia mujer
👨‍👦	familia: hombre y niño	familia
👨‍👦‍👦	familia: hombre, niño, niño	familia hombre
👨‍👧	familia: hombre y niña	familia
👨‍👧‍👦	familia: hombre, niña, niño	familia hombre nina
👨‍👧‍👧	familia: hombre, niña, niña	familia hombre
👩‍👦	familia: mujer y niño	familia
👩‍👦‍👦	familia: mujer, niño, niño	familia mujer
👩‍👧	familia: mujer y niña	familia
👩‍👧‍👦	familia: mujer, niña, niño	familia mujer nina
👩‍👧‍👧	familia: mujer, niña, niña	familia mujer
🗣️	cabeza parlante	cara hablar silueta
👤	silueta de busto
👥	dos siluetas de bustos
🫂	personas abrazándose	abrazo adios despedida gracias saludo
👪	familia
🧑‍🧑‍🧒	familia: adulto, adulto, niño	adulto familia		15.1
🧑‍🧑‍🧒‍🧒	familia: adulto, adulto, niño, niño	adulto familia		15.1
🧑‍🧒	familia: adulto, niño	adulto familia		15.1
🧑‍🧒‍🧒	familia: adulto, niño, niño	adulto familia		15.1
👣	huellas de pies
🫆	huella dactilar	delito detective forense digital identidad misterio rastro seguridad		16.0`],
["🐶", "Animales y naturaleza", `🐵	cara de mono
🐒	mono	macaco simio
🦍	gorila	primate simio
🦧	orangután	mono primate simio
🐶	cara de perro	mascota
🐕	perro	cachorro perrete perrito
🦮	perro guía	accesibilidad ciego invidente lazarillo
🐕‍🦺	perro de servicio	accesibilidad apoyo asistencia
🐩	caniche	perrito perro
🐺	lobo	cara
🦊	zorro	cara
🦝	mapache	astuto curioso ladino maquillaje ojeras
🐱	cara de gato	mascota
🐈	gato	gatete minino
🐈‍⬛	gato negro	mala suerte
🦁	león	cara leo zodiaco
🐯	cara de tigre
🐅	tigre	felino
🐆	leopardo	felino
🐴	cara de caballo
🫎	alce	animal asta ciervo canadiense cuernos mamifero uapiti		15.0
🫏	burro	animal asno borrico mamifero mula terco		15.0
🐎	caballo	carreras caballos ecuestre
🦄	unicornio	cara
🦓	cebra	raya
🦌	ciervo	bambi cervatillo
🦬	bisonte	bufalo cibolo
🐮	cara de vaca
🐂	buey	cabestro tauro zodiaco
🐃	búfalo de agua
🐄	vaca	bovino res
🐷	cara de cerdo	gorrino
🐖	cerdo	cochino gorrino puerco
🐗	jabalí	cerdo salvaje
🐽	nariz de cerdo	cara morro
🐏	carnero	aries morueco zodiaco
🐑	oveja	borrego cordero ovino
🐐	cabra	capricornio caprino chivo zodiaco
🐪	dromedario	camello desierto joroba
🐫	camello	bactriano desierto dromedario jorobas
🦙	llama	alpaca guanaco lana vicuna
🦒	jirafa	manchas
🐘	elefante	paquidermo
🦣	mamut	colmillo extinguido lanudo
🦏	rinoceronte	paquidermo
🦛	hipopótamo	paquidermo
🐭	cara de ratón
🐁	ratón	roedor
🐀	rata	roedor
🐹	hámster	cara mascota
🐰	cara de conejo	mascota
🐇	conejo	conejito gazapo
🐿️	ardilla
🦫	castor	roedor
🦔	erizo	espinas puas
🦇	murciélago	vampiro
🐻	oso	cara
🐻‍❄️	oso polar	artico blanco
🐨	koala	cara marsupial
🐼	panda	cara oso
🦥	perezoso	gandul lento vago
🦦	nutria	bromista jugueton pesca
🦨	mofeta	apestar hedor mal olor peste tufo
🦘	canguro	marsupial saltar salto
🦡	tejón	ratel miel melero
🐾	huellas de pezuñas
🦃	pavo	ave
🐔	gallina	ave gallinacea pollo
🐓	gallo	ave gallina gallinacea pollo
🐣	pollito rompiendo el cascarón	ave huevo pollo
🐤	pollito	ave pollo polluelo
🐥	pollito de frente	ave pollo
🐦	pájaro	ave pajarillo
🐧	pingüino	ave
🕊️	paloma	ave pajaro paz
🦅	águila	ave
🦆	pato	ave
🦢	cisne	ave patito feo
🦉	búho	ave lechuza pajaro
🦤	dodo	ave dronte extinguido mauricio pajaro
🪶	pluma	ave ligero pajaro plumaje
🦩	flamenco	extravangante ostentoso tropical
🦚	pavo real	ave orgulloso plumas
🦜	loro	ave hablar papagayo pirata
🪽	ala	angel angelical ave mitologia pajaro volar		15.0
🐦‍⬛	pájaro negro	cuervo grajo mirlo		15.0
🪿	oca	ave ganso graznar pajaro		15.0
🐦‍🔥	fénix	ave fuego fantasia reencarnacion renacer		15.1
🐸	rana	cara
🐊	cocodrilo	caiman
🐢	tortuga	galapago
🦎	lagarto	lagartija reptil
🐍	serpiente	culebra reptil vibora
🐲	cara de dragón	cuento fantasia
🐉	dragón	cuento fantasia
🦕	saurópodo	braquiosaurio brontosaurio diplodocus
🦖	t-rex	tiranosaurio rex
🐳	ballena soltando un chorro	agua
🐋	ballena	cachalote cetaceo
🐬	delfín	cetaceo
🫍	orca	ballena mar marino oceano		17.0
🦭	foca	leon marino
🐟	pez	pececillo pescado piscis zodiaco
🐠	pez tropical
🐡	pez globo
🦈	tiburón	pez
🐙	pulpo	cefalopodo octopodo
🐚	caracola	concha espiral
🪸	coral	arrecife oceano		14.0
🪼	medusa	invertebrado marino picadura picar		15.0
🦀	cangrejo	animal cancer zodiaco
🦞	bogavante	langosta marisco pinzas
🦐	gamba	camaron comida langostino marisco
🦑	calamar	comida molusco
🦪	ostra	buceo perla
🐌	caracol	caracola molusco
🦋	mariposa	bonito insecto
🫌	mariposa monarca	cambio esperanza fragil insecto metamorfosis migracion oruga transformacion		18.0
🐛	bicho	gusano insecto
🐜	hormiga	antenas insecto
🐝	abeja	insecto miel
🪲	escarabajo	bicho insecto
🐞	mariquita	cochinilla insecto
🦗	grillo	saltamontes
🪳	cucaracha	alimana bicho insecto plaga
🕷️	araña	insecto
🕸️	tela de araña	telarana
🦂	escorpión	escorpio zodiaco
🦟	mosquito	fiebre insecto malaria virus
🪰	mosca	basura bicho mal olor podrido
🪱	gusano	lombriz oruga parasito
🦠	microbio	ameba bacteria germen virus
💐	ramo de flores	bouquet
🌸	flor de cerezo
💮	flor blanca
🪷	loto	budismo flor hinduismo pureza		14.0
🏵️	roseta	flor planta
🌹	rosa	flor
🥀	flor marchita	marchitada marchitarse
🌺	flor de hibisco
🌻	girasol	flor sol
🌼	flor
🌷	tulipán	flor
🪻	campanilla	boca dragon flor jacinto lavanda lila lupino		15.0
🌱	planta joven	planton
🪴	planta de maceta	crecer tiesto
🌲	árbol de hoja perenne
🌳	árbol de hoja caduca	caducifolio
🌴	palmera	arbol palma
🌵	cactus	planta
🌾	espiga de arroz	planta
🌿	hierba	hoja verde
☘️	trébol	planta
🍀	trébol de cuatro hojas	suerte
🍁	hoja de arce
🍂	hojas caídas	caida
🍃	hojas revoloteando al viento	hoja revolotear soplar
🪹	nido vacío	anidacion anidamiento anidar		14.0
🪺	nido con huevos	anidacion anidamiento anidar		14.0
🍄	champiñón	hongo seta
🪾	árbol sin hojas	deshojado esteril invierno madera muerto ramas sequia tronco		16.0`],
["🍕", "Comida y bebida", `🍇	uvas	agracejo fruta racimo uva
🍈	melón	fruta
🍉	sandía	fruta
🍊	mandarina	fruta naranja
🍋	limón	citrico citron fruta
🍋‍🟩	lima	citrico fruta tropical		15.1
🍌	plátano	banana fruta
🍍	piña	ananas fruta
🥭	mango	fruta tropical
🍎	manzana roja	fruta poma
🍏	manzana verde	fruta poma
🍐	pera	fruta perilla
🍑	melocotón	durazno fruta
🍒	cerezas	cereza fruta guindas
🍓	fresa	freson fruta
🫐	arándanos	arandano azul baya frutos del bosque mirtilo
🥝	kiwi	comida fruta
🍅	tomate	ensalada fruta verdura
🫒	aceituna	aperitivo comida oliva
🥥	coco	palmera pina colada
🥑	aguacate	comida fruta
🍆	berenjena	fruto verdura
🥔	patata	comida papa verdura
🥕	zanahoria	comida verdura
🌽	espiga de maíz	mazorca mijo
🌶️	chile picante	planta
🫑	pimiento	aji chile morron rojo verdura
🥒	pepino	comida pepinillo verdura
🫝	pepinillo	aperitivo condimento encurtido fermentar pepino salmuera		18.0
🥬	verdura de hoja verde	bok choy col kale lechuga pak choi
🥦	brócoli	col repollo
🧄	ajo	condimento vampiro
🧅	cebolla	condimento llorar
🥜	cacahuetes	cacahuete comida fruto seco verdura
🫘	alubias	comida habichuela roja habichuelas judia judias legumbre		14.0
🌰	castaña	castano fruto seco
🫚	raíz de jengibre	cerveza especia garganta		15.0
🫛	vaina	edamame guisante judias legumbre soja verdura		15.0
🍄‍🟫	champiñón marrón	comida hongo naturaleza seta vegetal		15.1
🫜	túberculo comestible	chirivia comida ensalada huerto nabo rabano raiz remolacha vegetariano		16.0
🍞	pan de molde	rebanada tostada
🥐	cruasán	bollo comida croissant frances
🥖	baguete	baguette barra comida frances pan
🫓	pan sin levadura	arepa naan pita tortilla
🥨	bretzel	galleta salada pretzel
🥯	bagel	bocadillo pan panaderia
🥞	tortitas	comida dulce pancakes postre tortita
🧇	gofre	waffle
🧀	cuña de queso	trozo
🍖	carne con hueso	restaurante
🍗	muslo de pollo	restaurante
🥩	corte de carne	chuleta filete
🥓	beicon	bacon carne comida panceta
🍔	hamburguesa	burger
🍟	patatas fritas	papas restaurante
🍕	pizza	porcion restaurante
🌭	perrito caliente	salchicha
🥪	sándwich	bocadillo bocata emparedado
🌮	taco	comida mexicano
🌯	burrito	comida mexicano tex mex wrap
🫔	tamal	mejicano mexicano wrap
🥙	pan relleno	comida durum falafel kebab pita
🧆	falafel	albondiga garbanzo
🥚	huevo	comida
🍳	cocinar	freir huevo sarten
🥘	paella	arroz comida
🍲	olla de comida	puchero restaurante
🫕	fondue	chocolate olla queso suizo
🥣	cuenco con cuchara	cereal desayuno
🥗	ensalada	bol comida verde
🍿	palomitas	maiz
🧈	mantequilla	lacteo
🧂	sal	condimento salero
🥫	comida enlatada	conserva lata
🍱	caja de bento	comida restaurante
🍘	galleta de arroz
🍙	bola de arroz	japones onigiri restaurante
🍚	arroz cocido	restaurante
🍛	arroz con curry	restaurante
🍜	tazón de fideos	calientes chinos ramen
🍝	espagueti	pasta restaurante
🍠	patata asada	papa restaurante
🍢	brocheta	japones marisco oden pincho
🍣	sushi	restaurante
🍤	gamba frita	frito restaurante
🍥	pastel de pescado japonés	comida japonesa
🥮	pastel de luna	festival otono yuebing
🍡	dango	japones pincho postre restaurante
🥟	dumpling	comida gyoza jiaozi masa
🥠	galleta de la fortuna	adivinacion profecia supersticion
🥡	caja para llevar	recipiente restaurante
🍦	cucurucho de helado	dulce restaurante
🍧	granizado hawaiano	helado hielo postre raspado
🍨	helado	postre sorbete
🍩	dónut	berlina pastel rosquilla
🍪	galleta	dulce pasta postre
🎂	tarta de cumpleaños	celebracion
🍰	trozo de tarta	pedazo restaurante
🧁	magdalena	cupcake dulce reposteria
🥧	pastel	masa relleno
🍫	tableta de chocolate	barra restaurante
🍬	caramelo	chuche chucheria dulce golosina
🍭	piruleta	chuche chucheria dulce golosina
🍮	flan	dulce postre pudding
🍯	tarro de miel	dulce
🍼	biberón	bebe bibe bibi botella leche
🥛	vaso de leche	bebida
☕	bebida caliente	cafe
🫖	tetera	bebida infusion
🍵	tazón de té	bebida taza
🍶	sake	bar bebida botella restaurante tazon
🍾	botella descorchada	bar beber cava corcho
🍷	copa de vino	bar bebida vaso
🍸	copa de cóctel	bar restaurante
🍹	bebida tropical	bar restaurante
🍺	jarra de cerveza	bar restaurante
🍻	jarras de cerveza brindando	bar jarra restaurante
🥂	copas brindando	bebida brindar brindis celebracion copa
🥃	vaso de whisky	chupito copa licor
🫗	líquido derramándose	bebida derramar vacio vaso verter		14.0
🥤	vaso con pajita	refresco zumo
🧋	té de burbujas	boba bubble tea burbuja leche perla
🧃	tetrabrik	brick carton envase zumo
🧉	mate	bebida infusion
🧊	cubito de hielo	frio iceberg
🥢	palillos	cubiertos hashi
🍽️	cuchillo y tenedor con un plato	restaurante
🍴	tenedor y cuchillo	restaurante
🥄	cuchara	cubiertos cucharilla
🔪	cuchillo de cocina	arma cocinar
🫙	tarro	almacenar condimento frasco recipiente salsa vacio		14.0
🏺	ánfora	acuario beber jarra zodiaco`],
["🚌", "Viajes y lugares", `🌍	globo terráqueo mostrando Europa y África	mundo planeta tierra
🌎	globo terráqueo mostrando América	mundo planeta tierra
🌏	globo terráqueo mostrando Asia y Australia	mundo planeta tierra
🌐	globo terráqueo con meridianos	mundo tierra
🗺️	mapa mundial	mapamundi mundo
🗾	mapa de Japón
🧭	brújula	compas magnetico navegacion orientacion
🏔️	montaña con nieve	frio
⛰️	montaña	monte
🛘	desprendimiento	alud avalancha desastre montana peligro rocas terremoto		17.0
🌋	volcán	erupcion volcanica
🗻	monte Fuji	montana naturaleza
🏕️	camping	acampada campamento vacaciones
🏖️	playa y sombrilla
🏜️	desierto	arena
🏝️	isla desierta
🏞️	parque nacional
🏟️	estadio
🏛️	edificio clásico
🏗️	construcción	edificio obra
🧱	ladrillo	arcilla cemento muro pared
🪨	piedra	pedrusco pena penasco roca
🪵	madera	hoguera lena madero palos tronco
🛖	cabaña	casa yurta
🏘️	casas	edificio urbanizacion
🏚️	casa abandonada	deshabitada inhabitada vacia
🏠	casa	vivienda
🏡	casa con jardín	construccion vivienda
🏢	edificio de oficinas	construccion
🏣	oficina de correos japonesa	edificio japon
🏤	oficina de correos europea	edificio europa
🏥	hospital	doctor edificio medicina medico
🏦	banco	banca edificio
🏨	hotel	alojamiento edificio turismo
🏩	hotel del amor	edificio
🏪	tienda 24 horas	edificio establecimiento comestibles
🏫	colegio	edificio escuela
🏬	grandes almacenes	comercio
🏭	fábrica	edificio industria
🏯	castillo japonés	construccion
🏰	castillo europeo	construccion
💒	iglesia celebrando boda	romance
🗼	Torre de Tokio
🗽	Estatua de la Libertad	nueva nyc york
⛪	iglesia	cristianismo cruz edificio religion
🕌	mezquita	islam religion
🛕	templo hindú
🕍	sinagoga	judaismo religion
⛩️	santuario sintoísta	japon religion sintoismo
🕋	Kaaba	hach islam musulman religion umrah
⛲	fuente
⛺	tienda de campaña	camping vacaciones
🌁	bruma	niebla
🌃	noche estrellada	estrellas
🏙️	paisaje urbano	ciudad edificio
🌄	amanecer sobre montañas	montana salida sol
🌅	amanecer	salida del sol
🌆	ciudad al atardecer	edificios paisaje
🌇	puesta del sol	edificios
🌉	puente de noche
♨️	aguas termales	termas vapor
🎠	caballo de tiovivo	entretenimiento
🛝	tobogán	jugar parque atracciones		14.0
🎡	noria de feria	atracciones entretenimiento
🎢	montaña rusa	atracciones entretenimiento feria parque
💈	poste de barbero	barberia peluquero
🎪	carpa de circo	entretenimiento
🚂	locomotora de vapor	tren vehiculo
🚃	vagón	ferrocarril tranvia tren electrico vehiculo
🚄	tren de alta velocidad	ave ferrocarril rapido
🚅	tren bala	shinkansen vehiculo velocidad
🚆	tren	ferrocarril vehiculo
🚇	metro	subterraneo suburbano transporte
🚈	tren ligero	ferrocarril transporte
🚉	estación de tren
🚊	tranvía	transporte trolebus
🚝	monorraíl	ferrocarril monocarril transporte tren
🚞	ferrocarril de montaña	vehiculo
🚋	vagón de tranvía	vehiculo
🚌	autobús	bus transporte
🚍	autobús próximo	vehiculo
🚎	trolebús	transporte tranvia
🚐	minibús	autobus bus transporte
🚑	ambulancia	asistencia medica transporte vehiculo
🚒	coche de bomberos	camion fuego vehiculo
🚓	coche de policía	patrulla vehiculo
🚔	coche de policía próximo	patrulla vehiculo
🚕	taxi	coche vehiculo
🚖	taxi próximo	vehiculo
🚗	coche	automovil vehiculo
🚘	coche próximo	automovil vehiculo
🚙	vehículo deportivo utilitario	camping caravana furgoneta vacaciones
🛻	camioneta	pickup ranchera
🚚	camión de reparto	mercancias transporte vehiculo
🚛	camión articulado	trailer vehiculo
🚜	tractor	agricultura vehiculo
🏎️	coche de carreras
🏍️	moto	carreras motocicleta vehiculo
🛵	scooter	escuter moto
🦽	silla de ruedas manual	accesibilidad
🦼	silla de ruedas eléctrica	accesibilidad
🛺	mototaxi	rickshaw tuk
🚲	bicicleta	bici vehiculo
🛴	patinete
🛹	monopatín	skateboard tabla
🛼	patines	patin ruedas cuatro
🚏	parada de autobús
🛣️	autopista	carretera
🛤️	vía de tren
🛢️	barril de petróleo	bidon
⛽	surtidor de gasolina	bomba combustible
🛞	rueda	circulo girar neumatico rodar		14.0
🚨	luces de policía	coche
🚥	semáforo horizontal	luz senales trafico
🚦	semáforo	luz vertical senales trafico
🛑	señal de stop	octagono parada
🚧	obras	construccion senal
🛙	faro	baliza esperanza guia iluminacion luz mar maritimo navegacion senal		18.0
⚓	ancla	barco gancho
🛟	salvavidas	flotador rescate seguridad socorrista		14.0
⛵	velero	barco vela yate
🛶	canoa	barca barco piragua
🚤	lancha motora	barco vehiculo
🛳️	barco de pasajeros	vehiculo
⛴️	ferri	barco ferry
🛥️	barco a motor	vehiculo
🚢	barco	vehiculo
✈️	avión	aeroplano
🛩️	avioneta	avion
🛫	avión despegando	aeroplano salida
🛬	avión aterrizando	aeroplano llegada
🪂	paracaídas	ala delta paracaidismo paravela volar
💺	asiento de transporte	plaza silla
🚁	helicóptero	aspas rotores vehiculo volar
🚟	ferrocarril de suspensión	vehiculo
🚠	teleférico de montaña	cable funicular vehiculo
🚡	teleférico	aereo tranvia vehiculo
🛰️	satélite	espacio vehiculo
🚀	cohete	espacio vehiculo
🛸	platillo volante	ovni
🛎️	timbre de hotel	botones campanilla
🧳	equipaje	maleta viajar
⌛	reloj de arena sin tiempo	temporizador
⏳	reloj de arena con tiempo	cayendo temporizador
⌚	reloj
⏰	reloj despertador	alarma
⏱️	cronómetro	reloj
⏲️	temporizador	reloj
🕰️	reloj de sobremesa
🕛	12 en punto	12:00 doce reloj
🕧	doce y media	12:30 reloj
🕐	1 en punto	1:00 reloj una
🕜	una y media	1:30 reloj
🕑	2 en punto	2:00 dos reloj
🕝	dos y media	2:30 reloj
🕒	3 en punto	3:00 reloj tres
🕞	tres y media	3:30 reloj
🕓	4 en punto	4:00 cuatro reloj
🕟	cuatro y media	4:30 reloj
🕔	5 en punto	5:00 cinco reloj
🕠	cinco y media	5:30 reloj
🕕	6 en punto	6:00 reloj seis
🕡	seis y media	6:30 reloj
🕖	7 en punto	7:00 reloj siete
🕢	siete y media	7:30 reloj
🕗	8 en punto	8:00 ocho reloj
🕣	ocho y media	8:30 reloj
🕘	9 en punto	9:00 nueve reloj
🕤	nueve y media	9:30 reloj
🕙	10 en punto	10:00 diez reloj
🕥	diez y media	10:30 reloj
🕚	11 en punto	11:00 once reloj
🕦	once y media	11:30 reloj
🌑	luna nueva	oscuridad
🌒	luna creciente	cuarto espacio
🌓	luna en cuarto creciente	espacio
🌔	luna gibosa creciente
🌕	luna llena	plenilunio
🌖	luna gibosa menguante
🌗	luna en cuarto menguante
🌘	luna menguante
🌙	luna	creciente espacio
🌚	luna nueva con cara	espacio
🌛	luna de cuarto creciente con cara	espacio
🌜	luna de cuarto menguante con cara	creciente espacio
🌡️	termómetro	temperatura
☀️	sol	espacio rayos soleado
🌝	luna llena con cara
🌞	sol con cara	brillante
🪐	planeta con anillos	saturnino saturno
⭐	estrella	estelar
🌟	estrella brillante	resplandeciente
🌠	estrella fugaz	lluvia
🌌	Vía Láctea	espacio galaxia
☁️	nube	tiempo
⛅	sol detrás de una nube	con nubes
⛈️	nube con rayo y lluvia	trueno
🌤️	sol detrás de una nube pequeña
🌥️	sol detrás de una nube grande
🌦️	sol detrás de una nube con lluvia
🌧️	nube con lluvia
🌨️	nube con nieve	frio
🌩️	nube con rayo
🌪️	tornado	nube torbellino
🌫️	niebla	nube
🌬️	cara de viento	nube soplar
🌀	ciclón	mareo tifon tornado
🌈	arcoíris	colores lluvia
🌂	paraguas cerrado	accesorios lluvia
☂️	paraguas	lluvia abierto
☔	paraguas con gotas de lluvia
⛱️	sombrilla en la arena	sol
⚡	alto voltaje	electricidad peligro senal
❄️	copo de nieve	frio
☃️	muñeco de nieve con nieve
⛄	muñeco de nieve	sin
☄️	cometa espacial	espacio meteorito
🪋	meteorito	apocalipsis bola fuego caida espacio estrella gravedad roca		18.0
🔥	fuego	llama
💧	gota	agua comic sudor
🌊	ola de mar	oceano`],
["⚽", "Actividades", `🎃	calabaza de Halloween	celebracion linterna
🎄	árbol de Navidad	abeto celebracion
🎆	fuegos artificiales	celebracion
🎇	bengala	celebracion fuegos artificiales
🧨	petardo	dinamita explosivo fuegos artificiales
✨	chispas	bengala estrellas
🎈	globo	celebracion
🎉	cañón de confeti	celebracion fiesta
🎊	bola de confeti	celebracion
🎋	árbol de tanabata	celebracion festividad
🎍	decoración de pino	ano nuevo japones bambu celebracion kadomatsu
🎎	muñecas japonesas	celebracion festival hinamatsuri
🎏	banderín de carpas	carpa celebracion koinobori
🎐	campanilla de viento	furin
🎑	ceremonia de contemplación de la luna	celebracion tsukimi
🧧	sobre rojo	buena suerte hongbao lai see regalo
🎀	lazo	celebracion
🎁	regalo	celebracion envoltorio presente envuelto
🎗️	lazo conmemorativo
🎟️	entradas	acceso admision entrada evento
🎫	tique	acceso admision
🎖️	medalla militar	celebracion
🏆	trofeo	premio
🏅	medalla deportiva	premio
🥇	medalla de oro	primero
🥈	medalla de plata	segundo
🥉	medalla de bronce	tercero
⚽	balón de fútbol
⚾	béisbol	balon baseball pelota
🥎	pelota de softball	bola
🏀	balón de baloncesto	canasta deporte
🏐	pelota de voleibol	balon juego
🏈	balón de fútbol americano	deporte
🏉	balón de rugby	deporte
🎾	pelota de tenis	deporte
🥏	disco volador	frisbee
🎳	bolos	bola juego
🏏	críquet	juego pelota
🏑	hockey sobre hierba	juego palo pelota
🏒	hockey sobre hielo	disco palo
🥍	lacrosse	bola palo pelota raqueta
🏓	tenis de mesa	juego pelota ping pong
🏸	bádminton	pluma raqueta volante
🥊	guante de boxeo	deporte
🥋	uniforme de artes marciales	judo karate taekwondo
🥅	portería	deporte red
⛳	banderín en hoyo	golf
⛸️	patín de hielo
🎣	caña de pescar	entretenimiento esparcimiento pesca pez
🤿	máscara de buceo	bucear buzo esnorquel tubo
🎽	camiseta sin mangas	banda con correr deporte
🎿	esquís	esqui esquies nieve
🛷	trineo
🥌	piedra de curling	juego roca
🎯	diana	blanco juego
🪀	yoyó	dieta efecto fluctuar juguete
🪁	cometa	juguete planear viento volar
🔫	pistola de agua	juguete verano
🎱	bola negra de billar	ocho juego
🔮	bola de cristal	adivinacion buena fortuna
🪄	varita mágica	bruja hechicero magia mago prestidigitacion
🎮	mando de videoconsola	juego videojuego
🕹️	joystick	juego mando palanca videojuego
🎰	máquina tragaperras	juego
🎲	dado	juego
🧩	pieza de puzle	conectar pista rompecabezas
🧸	osito de peluche	juguete oso
🪅	piñata	caballito celebracion fiesta
🪩	bola de espejos	bailar brillar disco discoteca fiesta		14.0
🪆	muñeca rusa	babushka mamushka matrioska rusia
♠️	palo de picas	carta juego
♥️	palo de corazones	carta juego
♦️	palo de diamantes	carta juego
♣️	palo de tréboles	carta juego
♟️	peón de ajedrez
🃏	comodín	joker
🀄	dragón rojo de mahjong	juego
🎴	cartas de flores	carta flor hanafuda naipe japones
🎭	máscaras de teatro	actuacion arte artes escenicas entretenimiento
🖼️	cuadro enmarcado	marco museo
🎨	paleta de pintor	arte artista pintura
🧵	hilo	aguja carrete coser costura
🪡	aguja de coser	bordado hilar punto tejer
🧶	ovillo	bola croche punto tejer
🪢	nudo	anudar atar enredar trenzar`],
["💡", "Objetos", `👓	gafas	accesorios ojo ropa
🕶️	gafas de sol	ojo oscuras
🥽	gafas de protección	nadar ocular soldar
🥼	bata de laboratorio	cientifico doctor experimento medico
🦺	chaleco de seguridad	emergencia
👔	corbata	accesorio ropa
👕	camiseta	ropa
👖	vaqueros	pantalones ropa
🧣	bufanda	abrigo cuello
🧤	guantes	mano
🧥	abrigo	chaqueton
🧦	calcetines	pies ropa
👗	vestido	mujer ropa
👘	kimono	japones ropa
🥻	sari	prenda ropa vestido
🩱	traje de baño de una pieza	banador
🩲	ropa interior	banador bragas braguitas calzoncillos slip
🩳	pantalones cortos	banador bermudas calzoncillos ropa interior shorts
👙	bikini	bano playa ropa
👚	ropa de mujer	blusa camisa femenina
🪭	abanico abierto	airear bailar calor feria flamenco		15.0
👛	monedero	accesorios cartera complementos
👜	bolso	accesorios complementos
👝	bolso de mano	accesorios cartera complementos
🛍️	bolsas de compras	bolsa compra
🎒	mochila escolar	colegio
🩴	chancla	dedo chancleta chinela sandalia
👞	zapato de hombre	calzado ropa
👟	zapatilla deportiva	calzado correr ropa tenis
🥾	bota de senderismo	camping mochilero
🥿	bailarina	calzado zapato
👠	zapato de tacón	mujer
👡	sandalia de mujer	calzado ropa
🩰	zapatillas de ballet	bailar bale danza
👢	bota de mujer	calzado ropa
🪮	peineta	afro peine pelo		15.0
👑	corona	accesorios complementos reina rey
👒	sombrero de mujer	accesorio ropa
🎩	sombrero de copa	chistera ropa
🎓	birrete	celebracion gorro graduacion
🧢	gorra con visera	beisbol
🪖	casco militar	ejercito guerra guerrero soldado
⛑️	casco con una cruz blanca	ayuda cara
📿	rosario	collar cuentas religion
💄	pintalabios	barra cosmetica labios maquillaje
💍	anillo	diamante
💎	piedra preciosa	diamante gema joya
🔇	altavoz silenciado	con marca cancelacion mute silencio
🔈	altavoz a volumen bajo
🔉	altavoz a volumen medio	con
🔊	altavoz a volumen alto
📢	altavoz de mano	comunicacion
📣	megáfono	comunicacion
📯	corneta de posta
🔔	campana
🔕	campana con signo de cancelación	ruido
🎼	pentagrama	musica partitura
🎵	nota musical	musica
🎶	notas musicales	musica
🎙️	micrófono de estudio	musica
🎚️	control de volumen	fader
🎛️	ruedas de control	diales musica potenciometros
🎤	micrófono	entretenimiento karaoke micro
🎧	auricular	cascos
📻	radio
🎷	saxofón	instrumento musical musica saxo
🎺	trompeta	instrumento musical musica
🪊	trombón	instrumento jazz metal musica triste viento		17.0
🪗	acordeón	concertina
🎸	guitarra	instrumento musical musica
🎹	teclado musical	instrumento musica piano
🎻	violín	instrumento musical musica
🪕	banjo	banyo cuerda instrumento musica
🥁	tambor	baquetas musica
🪘	tamboril	conga ritmo tambor
🪇	maracas	agitar brasil instrumento movimiento musica percusion		15.0
🪈	flauta	flautin instrumento viento madera musica		15.0
🪉	arpa	amor cupido harpa instrumento musica orquesta		16.0
📱	teléfono móvil	celular
📲	móvil con una flecha	llamada recibir telefono
☎️	teléfono
📞	auricular de teléfono	comunicacion
📟	busca	comunicacion localizador
📠	máquina de fax	comunicacion
🔋	pila	bateria
🪫	batería baja	carga electronico energia pila		14.0
🔌	enchufe eléctrico	corriente electricidad
💻	ordenador portátil	personal
🖥️	ordenador de sobremesa
🖨️	impresora	ordenador
⌨️	teclado	ordenador
🖱️	ratón de ordenador
🖲️	bola de desplazamiento	ordenador trackball
💽	minidisc	disco
💾	disquete	disco 1/2
💿	disco óptico
📀	disco DVD
🧮	ábaco	calculo contar matematicas
🎥	cámara de cine	entretenimiento pelicula
🎞️	fotograma de película	cine
📽️	proyector de cine	pelicula
🎬	claqueta	cine entretenimiento pelicula
📺	televisión
📷	cámara de fotos
📸	cámara con flash
📹	videocámara	camara video
📼	cinta de vídeo
🔍	lupa orientada hacia la izquierda	buscar
🔎	lupa orientada hacia la derecha	buscar
🕯️	vela	luz
💡	bombilla	comic electricidad idea luz
🔦	linterna	luz
🏮	lámpara japonesa	izakaya roja linterna restaurante
🪔	lámpara de aceite	diya
📔	cuaderno con tapa decorativa	decoracion
📕	libro cerrado
📖	libro abierto
📗	libro verde
📘	libro azul
📙	libro naranja
📚	libros	libro
📓	cuaderno	libreta
📒	libro de contabilidad	cuaderno
📃	página doblada	documento
📜	pergamino	papel
📄	página hacia arriba	anverso documento
📰	periódico	diario
🗞️	periódico enrollado	noticias papel
📑	marcadores	pestanas
🔖	marcapáginas	marcador
🏷️	etiqueta
🪙	moneda	dinero metal oro plata tesoro
💰	bolsa de dinero	dolares
🪎	cofre de tesoro	botin dinero joyas objetos valor oro piedras preciosas plata		17.0
💴	billete de yen	banco dinero
💵	billete de dólar	banco dinero
💶	billete de euro	banco dinero
💷	billete de libra	banco dinero
💸	billete con alas	banco dinero
💳	tarjeta de crédito
🧾	recibo	contabilidad prueba teneduria libros testimonio
💹	mercado al alza	alcista tabla
✉️	sobre	carta correo
📧	correo electrónico	comunicacion sobre
📨	sobre entrante	carta comunicacion correo electronico
📩	sobre con flecha	carta comunicacion correo electronico
📤	bandeja de salida	comunicacion correo enviado
📥	bandeja de entrada	comunicacion correo recibido
📦	paquete	caja
📫	buzón cerrado con la bandera levantada	contenido
📪	buzón cerrado con la bandera bajada	vacio
📬	buzón abierto con la bandera levantada	contenido
📭	buzón abierto con la bandera bajada	vacio
📮	buzón	cartas correo
🗳️	urna con papeleta	voto
✏️	lápiz	escolar escribir lapicero
✒️	pluma negra	boligrafo escribir tinta
🖋️	estilográfica	boligrafo escribir pluma tinta
🖊️	bolígrafo	boli escribir
🖌️	pincel	pintar
🖍️	lápiz de cera
📝	cuaderno de notas	comunicacion
🪌	goma de borrar	correccion deshacer dibujar eliminar equivocacion error escribir quitar		18.0
💼	maletín	cartera documentos
📁	carpeta de archivos	archivo
📂	carpeta de archivos abierta	archivo
🗂️	separador de fichas	fichero
📅	calendario	fecha
📆	calendario recortable	fecha
🗒️	bloc de notas de espiral	cuaderno
🗓️	calendario de espiral
📇	organizador de fichas	cartera ficha tarjetas
📈	gráfica de evolución ascendente	grafico tendencia
📉	gráfica de evolución descendente	grafico tendencia
📊	gráfico de barras
📋	portapapeles	papeles pinza tabla
📌	chincheta	tachuela
📍	chincheta redonda
📎	clip
🖇️	clips unidos	union
📏	regla
📐	escuadra	regla triangular triangulo
✂️	tijeras	cortar herramienta
🗃️	archivador de tarjetas	archivo caja
🗄️	archivador	archivos oficina organizador
🗑️	papelera	basura cubo
🔒	candado cerrado	cerrar
🔓	candado abierto	abrir
🔏	candado con pluma estilográfica	cerrado privacidad
🔐	candado cerrado y llave	seguro
🔑	llave	contrasena
🗝️	llave antigua
🪍	red con mango	atrapar capturar cazamariposas cazar malla pescar		18.0
🔨	martillo	herramienta
🪓	hacha	cortar dividir hachuela madera talar
⛏️	pico	herramienta mina
⚒️	martillo y pico	herramienta
🛠️	martillo y llave inglesa	herramienta
🗡️	puñal	arma cuchillo daga
⚔️	espadas cruzadas	arma
💣	bomba	comic emocion
🪃	bumerán	boomerang rebotar
🏹	arco y flecha	arquero sagitario zodiaco
🛡️	escudo	defensa
🪚	sierra de carpintería	carpintero herramienta talar
🔧	llave inglesa	herramienta
🪛	destornillador	atornillador herramienta tornillo
🔩	tornillo y tuerca	herramienta
⚙️	engranaje	herramienta
🗜️	tornillo de banco	herramienta
⚖️	balanza	justicia libra peso zodiaco
🦯	bastón	accesibilidad ceguera ciega ciego invidente
🔗	eslabón
⛓️‍💥	cadena rota	esposas libertad romper rotura		15.1
⛓️	cadenas	cadena
🪝	gancho	agarrar anzuelo atrapar garfio
🧰	caja de herramientas	armario herramienta mecanico
🧲	imán	atraccion herradura magnetico
🪜	escalera	escalar escalerilla escalon peldano
🪏	pala	agujero cavar enterrar excavar hoyo huerto nieve planta		16.0
⚗️	alambique	herramienta quimica
🧪	tubo de ensayo	ciencia experimento laboratorio quimica quimico
🧫	placa de petri	bacterias biologia biologo cultivo laboratorio
🧬	adn	biologo evolucion gen genetica vida
🔬	microscopio	instrumento laboratorio
🔭	telescopio	astronomia instrumento
📡	antena de satélite	comunicacion
💉	jeringuilla	aguja jeringa medicina medico
🩸	gota de sangre	donacion donar herida medicina
💊	píldora	comprimido medicina medico pastilla
🩹	tirita	aposito
🩼	muleta	ayuda para movilidad baston discapacidad lesion palo		14.0
🩺	estetoscopio	corazon doctor fonendoscopio latido medicina medico
🩻	radiografía	doctor doctora esqueleto huesos medico rayos		14.0
🚪	puerta
🛗	ascensor	accesibilidad elevador montacargas
🪞	espejo	especulo reflector reflejo
🪟	ventana	abertura apertura cristal marco transparente vista
🛏️	cama	dormir hotel
🛋️	sofá y lámpara	hotel
🪑	silla	asiento sentarse
🚽	inodoro	bano vater
🪠	desatascador	fontanero retrete servicio succion
🚿	ducha	agua bano
🛁	bañera	bano
🪤	trampa de ratones	cebo cepo enganar raton ratonera
🪒	cuchilla de afeitar	afeitado afilado barbero navaja
🧴	bote de crema	champu hidratante protector solar
🧷	imperdible	panal punk rock
🧹	escoba	barrer bruja fregar
🧺	cesta	colada cosecha picnic
🧻	rollo de papel	absorbente higienico
🪣	cubo	balde barreno cuba cubeta
🧼	jabón	banarse enjabonarse jabonera lavarse pastilla
🫧	burbujas	bajo agua eructar jabon limpiar		14.0
🪥	cepillo de dientes	dental higiene limpio servicio
🧽	esponja	absorbente limpiar poroso
🧯	extintor	apagar extinguir incendio
🛒	carrito de la compra	carro supermercado
🚬	cigarrillo	cigarro fumar
⚰️	ataúd	muerte
🪦	lápida	cementario estela sepulcro tumba
⚱️	urna funeraria	muerte
🧿	ojo turco	amuleto mal nazar talisman
🪬	hamsa	amuleto fatima jamsa mano maria miriam		14.0
🗿	estatua moái	pascua
🪧	letrero	anuncio aviso cartel pancarta poste
🪪	carné de identidad	conducir credenciales identificacion permiso seguridad		14.0`],
["💟", "Símbolos", `🏧	señal de cajero automático	atm banco
🚮	señal de usar papelera	basura tirar
🚰	agua potable
♿	símbolo de silla de ruedas	acceso senal
🚹	aseo para hombres	caballeros bano senal con hombre servicio
🚺	señal de aseo para mujeres	senoras bano con una mujer servicio
🚻	señal de aseos	servicios
🚼	señal de bebé	cambiar lactancia
🚾	aseos	lavabo servicios
🛂	control de pasaportes
🛃	aduana
🛄	recogida de equipajes	equipaje maleta
🛅	consigna	deposito equipaje servicio
⚠️	advertencia	cuidado senal
🚸	niños cruzando	senal
⛔	dirección prohibida	prohibido senal
🚫	prohibido	entrar pasar prohibicion
🚳	bicicletas prohibidas	bicicleta prohibido vehiculo
🚭	prohibido fumar	senal
🚯	prohibido tirar basura	senal
🚱	agua no potable
🚷	prohibido el paso de peatones	peaton senal
📵	prohibido el uso de móviles	movil hacer llamadas telefono
🔞	prohibido para menos de 18 años	apto menores
☢️	radiactivo	radiactividad radioactividad radioactivo senal
☣️	riesgo biológico	peligro senal
⬆️	flecha hacia arriba	direccion norte
↗️	flecha hacia la esquina superior derecha	arriba direccion noreste
➡️	flecha hacia la derecha	direccion este
↘️	flecha hacia la esquina inferior derecha	abajo direccion sudeste
⬇️	flecha hacia abajo	direccion sur
↙️	flecha hacia la esquina inferior izquierda	abajo direccion suroeste
⬅️	flecha hacia la izquierda	oeste
↖️	flecha hacia la esquina superior izquierda	arriba direccion noroeste
↕️	flecha arriba y abajo	direccion
↔️	flecha izquierda y derecha	direccion
↩️	flecha derecha curvándose a la izquierda	curva direccion
↪️	flecha izquierda curvándose a la derecha	curva direccion
⤴️	flecha derecha curvándose hacia arriba	curva direccion
⤵️	flecha derecha curvándose hacia abajo	curva direccion
🔃	flechas verticales en sentido horario	senal recarga
🔄	flechas en sentido antihorario	direccion senal recarga
🔙	flecha BACK	atras con izquierda
🔚	flecha END	final con izquierda
🔛	flecha ON!	doble punta con palabra "on" encima senal
🔜	flecha SOON	con derecha
🔝	flecha TOP	arriba hacia con
🛐	lugar de culto	religion
⚛️	símbolo de átomo
🕉️	om	hindu religion
✡️	estrella de David	judaismo judio religion
☸️	rueda del dharma	budismo religion
☯️	yin yang	religion taoismo
✝️	cruz latina	cristianismo religion
☦️	cruz ortodoxa	religion
☪️	media luna y estrella	islam religion
☮️	símbolo de la paz
🕎	menorá	candelabro religion
🔯	estrella de seis puntas	adivinacion buena fortuna
🪯	khanda	religion sij sijismo sikh		15.0
♈	Aries	carnero horoscopo zodiaco
♉	Tauro	buey horoscopo toro zodiaco
♊	Géminis	gemelos horoscopo zodiaco
♋	Cáncer	cangrejo horoscopo zodiaco
♌	Leo	horoscopo leon zodiaco
♍	Virgo	horoscopo zodiaco
♎	Libra	balanza escala horoscopo justicia zodiaco
♏	Escorpio	escorpion horoscopo zodiaco
♐	Sagitario	arquero horoscopo zodiaco
♑	Capricornio	cabra horoscopo zodiaco
♒	Acuario	agua horoscopo zodiaco
♓	Piscis	horoscopo pescado pez zodiaco
⛎	Ofiuco	horoscopo portador serpiente zodiaco
🔀	reproducción aleatoria	cruzado flechas entrecruzadas
🔁	repetir	flechas repeticion
🔂	repetir una vez	flechas repeticion uno
▶️	reproducir	boton reproduccion flecha triangulo
⏩	avance rápido	avanzar doble flecha
⏭️	pista siguiente	raya vertical triangulos
⏯️	reproducir o pausa	triangulo
◀️	retroceso	izquierda triangulo
⏪	retroceso rápido	flecha doble izquierda rebobinado rebobinar
⏮️	pista anterior	atras escena triangulo
🔼	triángulo hacia arriba	boton
⏫	triángulo doble hacia arriba	flecha
🔽	triángulo hacia abajo	boton
⏬	triángulo doble hacia abajo
⏸️	pausa	barras boton vertical
⏹️	detener	boton cuadrado parar
⏺️	grabar	boton circulo
⏏️	expulsar	boton
🎦	cine	entretenimiento pelicula
🔅	brillo bajo	senal tenue
🔆	brillo alto	brillante senal
📶	barras de cobertura	antena celular movil senal telefono
🛜	wifi	conexion inalambrica internet red wi-fi		15.0
📳	modo vibración	movil telefono celular
📴	teléfono móvil apagado	celular
♀️	signo femenino	mujer simbolo
♂️	signo masculino	hombre simbolo
⚧️	símbolo de transgénero
✖️	multiplicación	cancelar marca prohibido signo
➕	más	signo suma
➖	menos	resta signo
➗	división	signo
🟰	signo igual grueso	equivalencia igualdad matematicas mates		14.0
♾️	infinito	ilimitado siempre universal
‼️	exclamación doble	puntuacion sorpresa
⁉️	exclamación e interrogación
❓	interrogación roja	pregunta puntuacion signo
❔	interrogación blanca	pregunta puntuacion
❕	exclamación blanca	puntuacion
❗	exclamación roja	puntuacion signo
〰️	guion ondulado	marca sonido largo
💱	cambio de divisas	dinero divisa moneda
💲	símbolo de dólar	dinero
⚕️	símbolo de medicina	asclepio esculapio serpiente
♻️	símbolo de reciclaje	reciclar senal universal solido
⚜️	flor de lis
🔱	emblema de tridente	ancla
📛	etiqueta identificativa	nombre
🔰	símbolo japonés para principiante	amarillo verde
⭕	círculo rojo hueco	aro
✅	botón de marca de verificación	seleccion
☑️	casilla con marca de verificación	seleccion
✔️	marca de verificación	seleccion
❌	marca de cruz	cancelar tachado tachar
❎	botón con marca de cruz	casilla
➰	bucle	giro tirabuzon
➿	bucle doble
〽️	marca de alternancia
✳️	asterisco de ocho puntas
✴️	estrella de ocho puntas
❇️	chispa
©️	copyright	simbolo
®️	marca registrada	simbolo
™️	símbolo de marca comercial
🫟	salpicadura	gotear liquido mancha manchar pintura salpicar tinta		16.0
#️⃣	Teclas: #	teclas
*️⃣	Teclas: *	teclas
0️⃣	tecla: 0	cero tecla
1️⃣	tecla: 1	tecla uno
2️⃣	tecla: 2	dos tecla
3️⃣	tecla: 3	tecla tres
4️⃣	tecla: 4	cuatro tecla
5️⃣	tecla: 5	cinco tecla
6️⃣	tecla: 6	seis tecla
7️⃣	tecla: 7	siete tecla
8️⃣	tecla: 8	ocho tecla
9️⃣	tecla: 9	nueve tecla
🔟	Teclas: 10	teclas
🔠	letras latinas mayúsculas	abcd
🔡	letras latinas minúsculas	abcd
🔢	números	1234 digitos
🔣	símbolos	〒♪&%
🔤	alfabeto latino	abc
🅰️	grupo sanguíneo A	tipo
🆎	grupo sanguíneo AB	tipo
🅱️	grupo sanguíneo B	tipo
🆑	borrar	simbolo
🆒	botón COOL	mola
🆓	botón FREE	gratis simbolo
ℹ️	información
🆔	símbolo de identificación	identidad
Ⓜ️	m en círculo
🆕	botón NEW	nuevo
🆖	botón NG	nuevo
🅾️	grupo sanguíneo tipo O
🆗	botón OK
🅿️	aparcamiento	parking
🆘	símbolo de socorro	ayuda sos
🆙	botón UP!	arriba informacion novedad simbolo
🆚	botón VS	contra frente simbolo versus
🈁	ideograma japonés para "aquí"	“aqui” katakana
🈂️	ideograma japonés para "de cortesía"	cortesia katakana
🈷️	ideograma japonés para "cantidad mensual"	“cantidad mensual” kanji
🈶	ideograma japonés para "de pago"	“de pago” kanji
🈯	ideograma japonés para "reservado"	kanji reservado
🉐	ideograma japonés para "ganga"	ganga kanji
🈹	ideograma japonés para "descuento"	descuento kanji
🈚	ideograma japonés para "gratis"	gratis kanji
🈲	ideograma japonés para "prohibido"	kanji prohibido
🉑	ideograma japonés para "aceptable"	aceptable kanji
🈸	ideograma japonés para "aplicación"	aplicacion kanji
🈴	ideograma japonés para "aprobado"	aprobado kanji
🈳	ideograma japonés para "vacante"	kanji vacante
㊗️	ideograma japonés para "enhorabuena"	enhorabuena kanji
㊙️	ideograma japonés para "secreto"	kanji secreto
🈺	ideograma japonés para "abierto"	abierto kanji
🈵	ideograma japonés para "completo"	completo kanji lleno
🔴	círculo rojo	geometria
🟠	círculo naranja
🟡	círculo amarillo
🟢	círculo verde
🔵	círculo azul	geometria
🟣	círculo morado	lila purpura
🟤	círculo marrón
⚫	círculo negro	geometria
⚪	círculo blanco	geometria
🟥	cuadrado rojo
🟧	cuadrado naranja
🟨	cuadrado amarillo
🟩	cuadrado verde
🟦	cuadrado azul
🟪	cuadrado morado	lila purpura
🟫	cuadrado marrón
⬛	cuadrado negro grande	geometria
⬜	cuadrado blanco grande	geometria
◼️	cuadrado negro mediano	geometria
◻️	cuadrado blanco mediano	geometria
◾	cuadrado negro mediano-pequeño	geometria
◽	cuadrado blanco mediano-pequeño	geometria
▪️	cuadrado negro pequeño	geometria
▫️	cuadrado blanco pequeño	geometria
🔶	rombo naranja grande	geometria
🔷	rombo azul grande	geometria
🔸	rombo naranja pequeño	geometria
🔹	rombo azul pequeño	geometria
🔺	triángulo rojo hacia arriba	geometria
🔻	triángulo rojo hacia abajo	geometria
💠	rombo con pétalo	flor geometria
🔘	botón de opción
🔳	botón cuadrado con borde blanco
🔲	botón cuadrado con borde negro`],
["🇨🇱", "Banderas", `🏁	bandera de cuadros	carreras deporte motor
🚩	bandera triangular	localizacion informativa
🎌	banderas cruzadas	celebracion japon
🏴	bandera negra	ondear
🏳️	bandera blanca	ondear
🏳️‍🌈	bandera del arcoíris
🏳️‍⚧️	bandera transgénero	azul blanco lgtb rosa
🏴‍☠️	bandera pirata	botin jolly roger tesoro
🇦🇨	Bandera: Isla de la Ascensión	bandera
🇦🇩	Bandera: Andorra	bandera
🇦🇪	Bandera: Emiratos Árabes Unidos	bandera
🇦🇫	Bandera: Afganistán	bandera
🇦🇬	Bandera: Antigua y Barbuda	bandera
🇦🇮	Bandera: Anguila	bandera
🇦🇱	Bandera: Albania	bandera
🇦🇲	Bandera: Armenia	bandera
🇦🇴	Bandera: Angola	bandera
🇦🇶	Bandera: Antártida	bandera
🇦🇷	Bandera: Argentina	bandera
🇦🇸	Bandera: Samoa Americana	bandera
🇦🇹	Bandera: Austria	bandera
🇦🇺	Bandera: Australia	bandera
🇦🇼	Bandera: Aruba	bandera
🇦🇽	Bandera: Islas Aland	bandera
🇦🇿	Bandera: Azerbaiyán	bandera
🇧🇦	Bandera: Bosnia y Herzegovina	bandera
🇧🇧	Bandera: Barbados	bandera
🇧🇩	Bandera: Bangladés	bandera
🇧🇪	Bandera: Bélgica	bandera
🇧🇫	Bandera: Burkina Faso	bandera
🇧🇬	Bandera: Bulgaria	bandera
🇧🇭	Bandera: Baréin	bandera
🇧🇮	Bandera: Burundi	bandera
🇧🇯	Bandera: Benín	bandera
🇧🇱	Bandera: San Bartolomé	bandera
🇧🇲	Bandera: Bermudas	bandera
🇧🇳	Bandera: Brunéi	bandera
🇧🇴	Bandera: Bolivia	bandera
🇧🇶	Bandera: Caribe neerlandés	bandera
🇧🇷	Bandera: Brasil	bandera
🇧🇸	Bandera: Bahamas	bandera
🇧🇹	Bandera: Bután	bandera
🇧🇻	Bandera: Isla Bouvet	bandera
🇧🇼	Bandera: Botsuana	bandera
🇧🇾	Bandera: Bielorrusia	bandera
🇧🇿	Bandera: Belice	bandera
🇨🇦	Bandera: Canadá	bandera
🇨🇨	Bandera: Islas Cocos	bandera
🇨🇩	Bandera: República Democrática del Congo	bandera
🇨🇫	Bandera: República Centroafricana	bandera
🇨🇬	Bandera: Congo	bandera
🇨🇭	Bandera: Suiza	bandera
🇨🇮	Bandera: Côte d’Ivoire	bandera
🇨🇰	Bandera: Islas Cook	bandera
🇨🇱	Bandera: Chile	bandera
🇨🇲	Bandera: Camerún	bandera
🇨🇳	Bandera: China	bandera
🇨🇴	Bandera: Colombia	bandera
🇨🇵	Bandera: Isla Clipperton	bandera
🇨🇶	Bandera: Sark	bandera		16.0
🇨🇷	Bandera: Costa Rica	bandera
🇨🇺	Bandera: Cuba	bandera
🇨🇻	Bandera: Cabo Verde	bandera
🇨🇼	Bandera: Curazao	bandera
🇨🇽	Bandera: Isla de Navidad	bandera
🇨🇾	Bandera: Chipre	bandera
🇨🇿	Bandera: Chequia	bandera
🇩🇪	Bandera: Alemania	bandera
🇩🇬	Bandera: Diego García	bandera
🇩🇯	Bandera: Yibuti	bandera
🇩🇰	Bandera: Dinamarca	bandera
🇩🇲	Bandera: Dominica	bandera
🇩🇴	Bandera: República Dominicana	bandera
🇩🇿	Bandera: Argelia	bandera
🇪🇦	Bandera: Ceuta y Melilla	bandera
🇪🇨	Bandera: Ecuador	bandera
🇪🇪	Bandera: Estonia	bandera
🇪🇬	Bandera: Egipto	bandera
🇪🇭	Bandera: Sáhara Occidental	bandera
🇪🇷	Bandera: Eritrea	bandera
🇪🇸	Bandera: España	bandera
🇪🇹	Bandera: Etiopía	bandera
🇪🇺	Bandera: Unión Europea	bandera
🇫🇮	Bandera: Finlandia	bandera
🇫🇯	Bandera: Fiyi	bandera
🇫🇰	Bandera: Islas Malvinas	bandera
🇫🇲	Bandera: Micronesia	bandera
🇫🇴	Bandera: Islas Feroe	bandera
🇫🇷	Bandera: Francia	bandera
🇬🇦	Bandera: Gabón	bandera
🇬🇧	Bandera: Reino Unido	bandera
🇬🇩	Bandera: Granada	bandera
🇬🇪	Bandera: Georgia	bandera
🇬🇫	Bandera: Guayana Francesa	bandera
🇬🇬	Bandera: Guernesey	bandera
🇬🇭	Bandera: Ghana	bandera
🇬🇮	Bandera: Gibraltar	bandera
🇬🇱	Bandera: Groenlandia	bandera
🇬🇲	Bandera: Gambia	bandera
🇬🇳	Bandera: Guinea	bandera
🇬🇵	Bandera: Guadalupe	bandera
🇬🇶	Bandera: Guinea Ecuatorial	bandera
🇬🇷	Bandera: Grecia	bandera
🇬🇸	Bandera: Islas Georgia del Sur y Sandwich del Sur	bandera
🇬🇹	Bandera: Guatemala	bandera
🇬🇺	Bandera: Guam	bandera
🇬🇼	Bandera: Guinea-Bisáu	bandera
🇬🇾	Bandera: Guyana	bandera
🇭🇰	Bandera: RAE de Hong Kong (China)	bandera
🇭🇲	Bandera: Islas Heard y McDonald	bandera
🇭🇳	Bandera: Honduras	bandera
🇭🇷	Bandera: Croacia	bandera
🇭🇹	Bandera: Haití	bandera
🇭🇺	Bandera: Hungría	bandera
🇮🇨	Bandera: Canarias	bandera
🇮🇩	Bandera: Indonesia	bandera
🇮🇪	Bandera: Irlanda	bandera
🇮🇱	Bandera: Israel	bandera
🇮🇲	Bandera: Isla de Man	bandera
🇮🇳	Bandera: India	bandera
🇮🇴	Bandera: Territorio Británico del Océano Índico	bandera
🇮🇶	Bandera: Irak	bandera
🇮🇷	Bandera: Irán	bandera
🇮🇸	Bandera: Islandia	bandera
🇮🇹	Bandera: Italia	bandera
🇯🇪	Bandera: Jersey	bandera
🇯🇲	Bandera: Jamaica	bandera
🇯🇴	Bandera: Jordania	bandera
🇯🇵	Bandera: Japón	bandera
🇰🇪	Bandera: Kenia	bandera
🇰🇬	Bandera: Kirguistán	bandera
🇰🇭	Bandera: Camboya	bandera
🇰🇮	Bandera: Kiribati	bandera
🇰🇲	Bandera: Comoras	bandera
🇰🇳	Bandera: San Cristóbal y Nieves	bandera
🇰🇵	Bandera: Corea del Norte	bandera
🇰🇷	Bandera: Corea del Sur	bandera
🇰🇼	Bandera: Kuwait	bandera
🇰🇾	Bandera: Islas Caimán	bandera
🇰🇿	Bandera: Kazajistán	bandera
🇱🇦	Bandera: Laos	bandera
🇱🇧	Bandera: Líbano	bandera
🇱🇨	Bandera: Santa Lucía	bandera
🇱🇮	Bandera: Liechtenstein	bandera
🇱🇰	Bandera: Sri Lanka	bandera
🇱🇷	Bandera: Liberia	bandera
🇱🇸	Bandera: Lesoto	bandera
🇱🇹	Bandera: Lituania	bandera
🇱🇺	Bandera: Luxemburgo	bandera
🇱🇻	Bandera: Letonia	bandera
🇱🇾	Bandera: Libia	bandera
🇲🇦	Bandera: Marruecos	bandera
🇲🇨	Bandera: Mónaco	bandera
🇲🇩	Bandera: Moldavia	bandera
🇲🇪	Bandera: Montenegro	bandera
🇲🇫	Bandera: San Martín	bandera
🇲🇬	Bandera: Madagascar	bandera
🇲🇭	Bandera: Islas Marshall	bandera
🇲🇰	Bandera: Macedonia del Norte	bandera
🇲🇱	Bandera: Mali	bandera
🇲🇲	Bandera: Myanmar (Birmania)	bandera
🇲🇳	Bandera: Mongolia	bandera
🇲🇴	Bandera: RAE de Macao (China)	bandera
🇲🇵	Bandera: Islas Marianas del Norte	bandera
🇲🇶	Bandera: Martinica	bandera
🇲🇷	Bandera: Mauritania	bandera
🇲🇸	Bandera: Montserrat	bandera
🇲🇹	Bandera: Malta	bandera
🇲🇺	Bandera: Mauricio	bandera
🇲🇻	Bandera: Maldivas	bandera
🇲🇼	Bandera: Malaui	bandera
🇲🇽	Bandera: México	bandera
🇲🇾	Bandera: Malasia	bandera
🇲🇿	Bandera: Mozambique	bandera
🇳🇦	Bandera: Namibia	bandera
🇳🇨	Bandera: Nueva Caledonia	bandera
🇳🇪	Bandera: Níger	bandera
🇳🇫	Bandera: Isla Norfolk	bandera
🇳🇬	Bandera: Nigeria	bandera
🇳🇮	Bandera: Nicaragua	bandera
🇳🇱	Bandera: Países Bajos	bandera
🇳🇴	Bandera: Noruega	bandera
🇳🇵	Bandera: Nepal	bandera
🇳🇷	Bandera: Nauru	bandera
🇳🇺	Bandera: Niue	bandera
🇳🇿	Bandera: Nueva Zelanda	bandera
🇴🇲	Bandera: Omán	bandera
🇵🇦	Bandera: Panamá	bandera
🇵🇪	Bandera: Perú	bandera
🇵🇫	Bandera: Polinesia Francesa	bandera
🇵🇬	Bandera: Papúa Nueva Guinea	bandera
🇵🇭	Bandera: Filipinas	bandera
🇵🇰	Bandera: Pakistán	bandera
🇵🇱	Bandera: Polonia	bandera
🇵🇲	Bandera: San Pedro y Miquelón	bandera
🇵🇳	Bandera: Islas Pitcairn	bandera
🇵🇷	Bandera: Puerto Rico	bandera
🇵🇸	Bandera: Territorios Palestinos	bandera
🇵🇹	Bandera: Portugal	bandera
🇵🇼	Bandera: Palaos	bandera
🇵🇾	Bandera: Paraguay	bandera
🇶🇦	Bandera: Catar	bandera
🇷🇪	Bandera: Reunión	bandera
🇷🇴	Bandera: Rumanía	bandera
🇷🇸	Bandera: Serbia	bandera
🇷🇺	Bandera: Rusia	bandera
🇷🇼	Bandera: Ruanda	bandera
🇸🇦	Bandera: Arabia Saudí	bandera
🇸🇧	Bandera: Islas Salomón	bandera
🇸🇨	Bandera: Seychelles	bandera
🇸🇩	Bandera: Sudán	bandera
🇸🇪	Bandera: Suecia	bandera
🇸🇬	Bandera: Singapur	bandera
🇸🇭	Bandera: Santa Elena	bandera
🇸🇮	Bandera: Eslovenia	bandera
🇸🇯	Bandera: Svalbard y Jan Mayen	bandera
🇸🇰	Bandera: Eslovaquia	bandera
🇸🇱	Bandera: Sierra Leona	bandera
🇸🇲	Bandera: San Marino	bandera
🇸🇳	Bandera: Senegal	bandera
🇸🇴	Bandera: Somalia	bandera
🇸🇷	Bandera: Surinam	bandera
🇸🇸	Bandera: Sudán del Sur	bandera
🇸🇹	Bandera: Santo Tomé y Príncipe	bandera
🇸🇻	Bandera: El Salvador	bandera
🇸🇽	Bandera: Sint Maarten	bandera
🇸🇾	Bandera: Siria	bandera
🇸🇿	Bandera: Esuatini	bandera
🇹🇦	Bandera: Tristán de Acuña	bandera
🇹🇨	Bandera: Islas Turcas y Caicos	bandera
🇹🇩	Bandera: Chad	bandera
🇹🇫	Bandera: Territorios Australes Franceses	bandera
🇹🇬	Bandera: Togo	bandera
🇹🇭	Bandera: Tailandia	bandera
🇹🇯	Bandera: Tayikistán	bandera
🇹🇰	Bandera: Tokelau	bandera
🇹🇱	Bandera: Timor-Leste	bandera
🇹🇲	Bandera: Turkmenistán	bandera
🇹🇳	Bandera: Túnez	bandera
🇹🇴	Bandera: Tonga	bandera
🇹🇷	Bandera: Turquía	bandera
🇹🇹	Bandera: Trinidad y Tobago	bandera
🇹🇻	Bandera: Tuvalu	bandera
🇹🇼	Bandera: Taiwán	bandera
🇹🇿	Bandera: Tanzania	bandera
🇺🇦	Bandera: Ucrania	bandera
🇺🇬	Bandera: Uganda	bandera
🇺🇲	Bandera: Islas menores alejadas de EE. UU.	bandera
🇺🇳	Bandera: Naciones Unidas	bandera
🇺🇸	Bandera: Estados Unidos	bandera
🇺🇾	Bandera: Uruguay	bandera
🇺🇿	Bandera: Uzbekistán	bandera
🇻🇦	Bandera: Ciudad del Vaticano	bandera
🇻🇨	Bandera: San Vicente y las Granadinas	bandera
🇻🇪	Bandera: Venezuela	bandera
🇻🇬	Bandera: Islas Vírgenes Británicas	bandera
🇻🇮	Bandera: Islas Vírgenes de EE. UU.	bandera
🇻🇳	Bandera: Vietnam	bandera
🇻🇺	Bandera: Vanuatu	bandera
🇼🇫	Bandera: Wallis y Futuna	bandera
🇼🇸	Bandera: Samoa	bandera
🇽🇰	Bandera: Kosovo	bandera
🇾🇪	Bandera: Yemen	bandera
🇾🇹	Bandera: Mayotte	bandera
🇿🇦	Bandera: Sudáfrica	bandera
🇿🇲	Bandera: Zambia	bandera
🇿🇼	Bandera: Zimbabue	bandera
🏴󠁧󠁢󠁥󠁮󠁧󠁿	Bandera: Inglaterra	bandera
🏴󠁧󠁢󠁳󠁣󠁴󠁿	Bandera: Escocia	bandera
🏴󠁧󠁢󠁷󠁬󠁳󠁿	Bandera: Gales	bandera`],
];
