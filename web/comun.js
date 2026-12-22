// Funciones compartidas de la web: copiar, desplegables animados y carga de
// los archivos que bajan los scripts de deploy.

// Valores a ajustar
const DURACION_MS = 250;
// Cuánto dura la confirmación de copiado y cuánto se desliza el aviso.
const COPIADO_MS = 2000;
const DESLIZ_PX = 12;

const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)");

// Anima el alto de un elemento entre dos valores en píxeles.
export function animarAlto(elemento, desde, hasta) {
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
export function botonCopiar(
  valor,
  { glifo = false, etiqueta = "Copiar" } = {},
) {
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
export function armarExpensas(contenedor, html) {
  contenedor.innerHTML = html;
  contenedor.querySelectorAll("[data-copiar]").forEach((dato) => {
    dato.after(botonCopiar(dato.textContent));
  });
}

// Lee un CSV con comillas opcionales y devuelve sus filas.
export function leerCsv(texto) {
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

// Valores a ajustar
// Característica de los teléfonos de las planillas de contactos que no la
// traen.
const CARACTERISTICA = "261";

// Celular de un contacto en formato internacional, sin "+", o null si no es
// un celular. Los que vienen sin característica ("15 …") y los que la traen
// son celulares; los números cortos (emergencias) no.
function celular(contacto) {
  const numero = contacto.replace(/\D/g, "");
  if (numero.startsWith("15") && numero.length === 9) {
    return "549" + CARACTERISTICA + numero.slice(2);
  }
  if (numero.startsWith(CARACTERISTICA) && numero.length === 10) {
    return "549" + numero;
  }
  return null;
}

// Links de un contacto: su sitio web, o su teléfono para llamar y, si es un
// celular, su WhatsApp.
function linksContacto(contacto) {
  if (/^https?:\/\//.test(contacto)) {
    return [{ destino: contacto, etiqueta: "Sitio web", nueva: true }];
  }
  const movil = celular(contacto);
  const telefono = movil ? "+" + movil : contacto.replace(/\D/g, "");
  const links = [{ destino: "tel:" + telefono, etiqueta: contacto }];
  if (movil) {
    links.push({
      destino: "https://wa.me/" + movil,
      etiqueta: "WhatsApp",
      nueva: true,
      clase: "whatsapp",
    });
  }
  return links;
}

// Arma la lista de contactos de una planilla con las columnas Nombre, Rubro
// y Contacto, en cualquier orden. La primera fila es el encabezado, y las
// filas vacías separan grupos.
export function armarContactos(contenedor, texto) {
  const [encabezado = [], ...filas] = leerCsv(texto);
  const [iNombre, iRubro, iContacto] = ["Nombre", "Rubro", "Contacto"].map(
    (nombre) => encabezado.findIndex((titulo) => titulo.trim() === nombre),
  );
  contenedor.textContent = "";
  let grupo = null;
  for (const fila of filas) {
    const [nombre, rubro, contacto] = [iNombre, iRubro, iContacto].map((i) =>
      (fila[i] || "").trim(),
    );
    if (!nombre && !contacto) {
      grupo = null;
      continue;
    }
    grupo ??= contenedor.appendChild(document.createElement("div"));
    grupo.className = "grupo";
    const item = grupo.appendChild(document.createElement("div"));
    item.className = "contacto";
    const datos = item.appendChild(document.createElement("div"));
    datos.appendChild(document.createElement("strong")).textContent = nombre;
    datos.appendChild(document.createElement("span")).textContent = rubro;
    if (!contacto) continue;
    const acciones = item.appendChild(document.createElement("div"));
    acciones.className = "acciones";
    for (const datosLink of linksContacto(contacto)) {
      const link = acciones.appendChild(document.createElement("a"));
      link.href = datosLink.destino;
      link.textContent = datosLink.etiqueta;
      if (datosLink.clase) link.className = datosLink.clase;
      if (datosLink.nueva) {
        link.target = "_blank";
        link.rel = "noopener";
      }
    }
  }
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
export function cerrarDemas(abre) {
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
export function animarDesplegable(desplegable) {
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
export function iniciar(armadores = {}) {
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
