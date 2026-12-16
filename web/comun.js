// Funciones compartidas de la web: copiar, desplegables animados y carga de
// los archivos que bajan los scripts de deploy.

// Valores a ajustar
const DURACION_MS = 250;
// Cuánto dura la confirmación de copiado y cuánto se desliza el aviso.
const COPIADO_MS = 2000;
const DESLIZ_PX = 12;

const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)");

// Anima el alto de un elemento entre dos valores en píxeles.
function animarAlto(elemento, desde, hasta) {
  return elemento.animate(
    { height: [desde + "px", hasta + "px"] },
    { duration: sinMovimiento.matches ? 0 : DURACION_MS, easing: "ease" },
  );
}

// Aviso "✓ Copiado" sobre el botón: entra desde la izquierda apareciendo y
// sale hacia la derecha desvaneciéndose.
function avisarCopiado(boton) {
  const aviso = boton.appendChild(document.createElement("span"));
  aviso.className = "aviso";
  aviso.textContent = "✓ Copiado";
  const desliz = sinMovimiento.matches ? 0 : DESLIZ_PX;
  const paso = (x, opacity, offset) => ({
    transform: `translate(${x}px, -50%)`,
    opacity,
    offset,
  });
  aviso.animate(
    [
      paso(-desliz, 0, 0),
      paso(0, 1, 0.15),
      paso(0, 1, 0.85),
      paso(desliz, 0, 1),
    ],
    { duration: COPIADO_MS, easing: "ease", fill: "forwards" },
  );
}

// Botón que copia un valor, con "Copiar" o la etiqueta que se le pase. Con
// glifo, es un ícono chico en vez del texto. Al copiar, confirma: el ícono
// con un aviso deslizante, y el botón de texto con un salto.
// La usan las páginas.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function botonCopiar(valor, { glifo = false, etiqueta = "Copiar" } = {}) {
  const reposo = glifo ? "⧉" : etiqueta;
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = glifo ? "copiar glifo" : "copiar";
  boton.textContent = reposo;
  boton.title = glifo ? "Copiar " + valor : etiqueta;
  boton.setAttribute("aria-label", boton.title);
  let espera;
  boton.addEventListener("click", (evento) => {
    evento.stopPropagation();
    navigator.clipboard.writeText(valor).then(() => {
      clearTimeout(espera);
      boton.textContent = glifo ? reposo : "¡Copiado!";
      boton.classList.remove("copiado");
      void boton.offsetWidth;
      boton.classList.add("copiado");
      if (glifo) avisarCopiado(boton);
      espera = setTimeout(() => {
        boton.textContent = reposo;
        boton.classList.remove("copiado");
      }, COPIADO_MS);
    });
  });
  return boton;
}

// Muestra el HTML de las expensas, con un botón para copiar al lado de cada
// elemento con data-copiar.
// La usan las páginas.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function armarExpensas(contenedor, html) {
  contenedor.innerHTML = html;
  contenedor.querySelectorAll("[data-copiar]").forEach((dato) => {
    dato.after(botonCopiar(dato.textContent));
  });
}

// Lee un CSV con comillas opcionales y devuelve sus filas.
// La usan las páginas.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function leerCsv(texto) {
  const filas = [[]];
  let campo = "";
  let entreComillas = false;
  for (let i = 0; i < texto.length; i++) {
    const letra = texto[i];
    if (entreComillas) {
      if (letra === "\"" && texto[i + 1] === "\"") campo += texto[++i];
      else if (letra === "\"") entreComillas = false;
      else campo += letra;
    } else if (letra === "\"") entreComillas = true;
    else if (letra === ",") {
      filas.at(-1).push(campo);
      campo = "";
    } else if (letra === "\n") {
      filas.at(-1).push(campo.replace(/\r$/, ""));
      filas.push([]);
      campo = "";
    } else campo += letra;
  }
  filas.at(-1).push(campo);
  return filas;
}

// Cierra un desplegable (<details>) animando el alto.
function cerrarDesplegable(desplegable) {
  const resumen = desplegable.querySelector(":scope > summary");
  animarAlto(
    desplegable,
    desplegable.offsetHeight,
    resumen.offsetHeight + 4,
  ).onfinish = () => (desplegable.open = false);
}

// Antes de abrir algo, cierra lo demás que esté abierto (desplegables y
// botones con aria-expanded), salvo lo que lo contiene o está adentro.
function cerrarDemas(abre) {
  const abiertos = "details[open] > summary, button[aria-expanded=\"true\"]";
  document.querySelectorAll(abiertos).forEach((otro) => {
    const loContiene
      = otro.matches("summary") && otro.parentElement.contains(abre);
    const adentro
      = abre.matches("summary") && abre.parentElement.contains(otro);
    if (!loContiene && !adentro) otro.click();
  });
}

// Abre y cierra un desplegable animando el alto.
function animarDesplegable(desplegable) {
  const resumen = desplegable.querySelector(":scope > summary");
  resumen.addEventListener("click", (evento) => {
    evento.preventDefault();
    if (desplegable.open) {
      cerrarDesplegable(desplegable);
      return;
    }
    cerrarDemas(resumen);
    const desde = desplegable.offsetHeight;
    desplegable.open = true;
    animarAlto(desplegable, desde, desplegable.offsetHeight);
  });
}

// Llena cada contenedor con data-archivo con la función de armadores que
// nombra su data-armar, y anima los desplegables de la página.
// La usan las páginas.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function iniciar(armadores = {}) {
  document.querySelectorAll("details").forEach(animarDesplegable);
  document.querySelectorAll("[data-archivo]").forEach((contenedor) => {
    fetch(contenedor.dataset.archivo)
      .then((respuesta) => {
        if (!respuesta.ok) throw new Error(respuesta.status);
        return respuesta.text();
      })
      .then((texto) => armadores[contenedor.dataset.armar](contenedor, texto))
      .catch(() => {
        contenedor.textContent = "No se pudo cargar el contenido.";
      });
  });
}
