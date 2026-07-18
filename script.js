/* ============================================================
   1. ESTADO EN MEMORIA
   - usuariosRegistrados: simula una "base de datos" de usuarios.
   - sesionActiva: controla si hay un login válido en curso.
     Mientras sea null, la sección "Inicio" queda bloqueada.
   No usa localStorage/sessionStorage: solo variables en memoria,
   por lo que se reinicia al recargar la página.
   ============================================================ */
const usuariosRegistrados = [];
let sesionActiva = null; // null = sin sesión; si hay login, guarda el objeto usuario
let productosCargados = false; // evita volver a pedirle a la API si ya se cargó una vez

/* carrito: array de objetos { id, title, price, thumbnail, cantidad }
   Un producto aparece una sola vez acá; la cantidad se ajusta con +/- */
const carrito = [];

/* ============================================================
   2. NAVEGACIÓN / COLAPSO DEL DOM
   Muestra una sección y oculta las otras dos usando la clase
   ".hidden" (display:none). Esto es lo que se pide como
   "colapso del DOM": las secciones no se eliminan, se
   insertan/retiran del flujo visual sin recargar el documento.
   ============================================================ */
function showPage(pageName){
  // Guard: nadie puede ver "landing" sin haber iniciado sesión antes.
  // Si se intenta acceder sin sesión, se redirige al login.
  if(pageName === 'landing' && !sesionActiva){
    pageName = 'login';
  }

  const paginas = ['landing', 'register', 'login'];

  paginas.forEach(function(nombre){
    const seccion = document.getElementById('page-' + nombre);
    const boton   = document.getElementById('nav-' + nombre);

    if(nombre === pageName){
      seccion.classList.remove('hidden');
      boton.classList.add('active');
    } else {
      seccion.classList.add('hidden');
      boton.classList.remove('active');
    }
  });

  // Sube el scroll al top al cambiar de "página"
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ============================================================
   3. UTILIDADES DE VALIDACIÓN
   ============================================================ */
function esEmailValido(valor){
  // Validación simple de formato de correo
  const patron = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return patron.test(valor);
}

function marcarCampo(idField, esValido){
  const campo = document.getElementById(idField);
  if(esValido){
    campo.classList.remove('invalid');
  } else {
    campo.classList.add('invalid');
  }
}

function mostrarEstado(idContenedor, mensaje, tipo){
  const contenedor = document.getElementById(idContenedor);
  contenedor.textContent = mensaje;
  contenedor.classList.remove('ok', 'fail');
  contenedor.classList.add(tipo); // 'ok' o 'fail'
}

/* ============================================================
   3.1 CONTROL DE SESIÓN (habilita/deshabilita "Inicio" y "Salir")
   ============================================================ */
function activarSesion(usuario){
  sesionActiva = usuario;

  const botonInicio = document.getElementById('nav-landing');
  const botonLogout = document.getElementById('nav-logout');
  const botonCarrito = document.getElementById('nav-cart');

  botonInicio.disabled = false;   // se puede navegar a Inicio
  botonLogout.classList.remove('hidden');
  botonCarrito.classList.remove('hidden');

  // Personaliza el saludo de la landing con el nombre del usuario
  document.getElementById('landing-saludo').textContent = 'Bienvenido/a, ' + usuario.nombre;

  cargarProductos(); // dispara la carga del catálogo (solo la 1ra vez)
}

function cerrarSesion(){
  sesionActiva = null;

  const botonInicio = document.getElementById('nav-landing');
  const botonLogout = document.getElementById('nav-logout');
  const botonCarrito = document.getElementById('nav-cart');

  botonInicio.disabled = true;   // vuelve a bloquear Inicio
  botonLogout.classList.add('hidden');
  botonCarrito.classList.add('hidden');

  // Vacía el carrito al cerrar sesión, para que el próximo usuario
  // que ingrese no vea productos de otra sesión anterior.
  carrito.length = 0;
  cerrarCarrito();
  actualizarContadorCarrito();
}

function handleLogout(){
  cerrarSesion();
  showPage('login');
}

/* ============================================================
   3.2 CATÁLOGO DE E-COMMERCE (consumo de API externa)
   Fuente: DummyJSON (https://dummyjson.com) — API pública gratuita,
   no requiere API key. Se piden 36 productos = grilla de 3x12.
   ============================================================ */
const API_PRODUCTOS_URL = 'https://dummyjson.com/products?limit=36';

async function cargarProductos(){
  if(productosCargados) return; // ya se cargó antes, no se vuelve a pedir

  const contenedor = document.getElementById('shop-grid');

  try{
    const respuesta = await fetch(API_PRODUCTOS_URL);

    if(!respuesta.ok){
      throw new Error('Respuesta HTTP ' + respuesta.status);
    }

    const datos = await respuesta.json();
    renderizarProductos(datos.products, contenedor);
    productosCargados = true;

  } catch(error){
    contenedor.innerHTML = '';
    const mensajeError = document.createElement('p');
    mensajeError.className = 'shop-status error';
    mensajeError.textContent = 'No se pudo cargar el catálogo. Intentá de nuevo más tarde.';
    contenedor.appendChild(mensajeError);
    console.error('Error al cargar productos:', error);
  }
}

/* Construye una tarjeta por producto usando createElement/textContent
   (en vez de innerHTML) para evitar inyección de HTML/script.
   Nota: la descripción del producto se omite intencionalmente
   de la tarjeta para mantener la grilla limpia y compacta. */
function renderizarProductos(productos, contenedor){
  contenedor.innerHTML = ''; // limpia el mensaje de "Cargando..."

  productos.forEach(function(producto){
    const tarjeta = document.createElement('div');
    tarjeta.className = 'product-card';

    const imagen = document.createElement('img');
    imagen.className = 'product-img';
    imagen.src = producto.thumbnail;
    imagen.alt = producto.title;
    imagen.loading = 'lazy';

    const nombre = document.createElement('h3');
    nombre.className = 'product-name';
    nombre.textContent = producto.title;

    const precio = document.createElement('p');
    precio.className = 'product-price';
    precio.textContent = '$' + producto.price;

    const botonAgregar = document.createElement('button');
    botonAgregar.type = 'button';
    botonAgregar.className = 'btn product-add-btn';
    botonAgregar.textContent = 'Agregar al carrito';
    // Closure: cada botón "recuerda" a qué producto pertenece
    botonAgregar.addEventListener('click', function(){
      agregarAlCarrito(producto);
    });

    tarjeta.appendChild(imagen);
    tarjeta.appendChild(nombre);
    tarjeta.appendChild(precio);
    tarjeta.appendChild(botonAgregar);

    contenedor.appendChild(tarjeta);
  });
}

/* ============================================================
   3.3 CARRITO DE COMPRAS
   ============================================================ */

/* Agrega un producto al carrito. Si ya estaba, solo suma +1
   a la cantidad en vez de duplicar la fila. */
function agregarAlCarrito(producto){
  const itemExistente = carrito.find(function(item){ return item.id === producto.id; });

  if(itemExistente){
    itemExistente.cantidad += 1;
  } else {
    carrito.push({
      id: producto.id,
      title: producto.title,
      price: producto.price,
      thumbnail: producto.thumbnail,
      cantidad: 1
    });
  }

  actualizarContadorCarrito();
  renderizarCarrito();
  abrirCarrito(); // feedback inmediato: se ve el carrito con el producto recién agregado
}

/* Suma o resta 1 a la cantidad de un producto ya en el carrito.
   delta = +1 (botón "+") o -1 (botón "-").
   Si la cantidad llega a 0, el producto se quita del carrito. */
function cambiarCantidad(idProducto, delta){
  const item = carrito.find(function(i){ return i.id === idProducto; });
  if(!item) return;

  item.cantidad += delta;

  if(item.cantidad <= 0){
    quitarDelCarrito(idProducto);
    return;
  }

  renderizarCarrito();
  actualizarContadorCarrito();
}

/* Elimina completamente un producto del carrito (botón "Quitar") */
function quitarDelCarrito(idProducto){
  const indice = carrito.findIndex(function(i){ return i.id === idProducto; });
  if(indice !== -1){
    carrito.splice(indice, 1);
  }
  renderizarCarrito();
  actualizarContadorCarrito();
}

/* Actualiza el número que se ve en el botón "Carrito (n)" del navbar,
   sumando las cantidades de todos los productos (no la cantidad de filas). */
function actualizarContadorCarrito(){
  const totalItems = carrito.reduce(function(acumulado, item){
    return acumulado + item.cantidad;
  }, 0);
  document.getElementById('cart-count').textContent = totalItems;
}

/* Redibuja la lista completa de productos dentro del modal del carrito,
   incluyendo los controles de cantidad (+/-) y el total general. */
function renderizarCarrito(){
  const contenedor = document.getElementById('cart-items');
  const totalEl = document.getElementById('cart-total');
  const botonPagar = document.getElementById('btn-pagar');

  contenedor.innerHTML = '';

  if(carrito.length === 0){
    const vacio = document.createElement('p');
    vacio.className = 'cart-empty';
    vacio.textContent = 'Tu carrito está vacío.';
    contenedor.appendChild(vacio);
    totalEl.textContent = '$0';
    botonPagar.disabled = true;
    return;
  }

  botonPagar.disabled = false;
  let totalGeneral = 0;

  carrito.forEach(function(item){
    const subtotal = item.price * item.cantidad;
    totalGeneral += subtotal;

    const fila = document.createElement('div');
    fila.className = 'cart-item';

    const imagen = document.createElement('img');
    imagen.className = 'cart-item-img';
    imagen.src = item.thumbnail;
    imagen.alt = item.title;

    const info = document.createElement('div');
    info.className = 'cart-item-info';

    const nombre = document.createElement('p');
    nombre.className = 'cart-item-name';
    nombre.textContent = item.title;

    const precio = document.createElement('p');
    precio.className = 'cart-item-price';
    precio.textContent = '$' + item.price + ' c/u · Subtotal: $' + subtotal.toFixed(2);

    info.appendChild(nombre);
    info.appendChild(precio);

    // Controles de cantidad: [ - ]  cantidad  [ + ]
    const controlCantidad = document.createElement('div');
    controlCantidad.className = 'qty-control';

    const botonMenos = document.createElement('button');
    botonMenos.type = 'button';
    botonMenos.className = 'qty-btn';
    botonMenos.textContent = '−';
    botonMenos.setAttribute('aria-label', 'Disminuir cantidad de ' + item.title);
    botonMenos.addEventListener('click', function(){ cambiarCantidad(item.id, -1); });

    const valorCantidad = document.createElement('span');
    valorCantidad.className = 'qty-value';
    valorCantidad.textContent = item.cantidad;

    const botonMas = document.createElement('button');
    botonMas.type = 'button';
    botonMas.className = 'qty-btn';
    botonMas.textContent = '+';
    botonMas.setAttribute('aria-label', 'Aumentar cantidad de ' + item.title);
    botonMas.addEventListener('click', function(){ cambiarCantidad(item.id, 1); });

    controlCantidad.appendChild(botonMenos);
    controlCantidad.appendChild(valorCantidad);
    controlCantidad.appendChild(botonMas);

    const botonQuitar = document.createElement('button');
    botonQuitar.type = 'button';
    botonQuitar.className = 'cart-remove';
    botonQuitar.textContent = 'Quitar';
    botonQuitar.addEventListener('click', function(){ quitarDelCarrito(item.id); });

    fila.appendChild(imagen);
    fila.appendChild(info);
    fila.appendChild(controlCantidad);
    fila.appendChild(botonQuitar);

    contenedor.appendChild(fila);
  });

  totalEl.textContent = '$' + totalGeneral.toFixed(2);
}

/* Abre/cierra el modal del carrito agregando o quitando .hidden */
function abrirCarrito(){
  renderizarCarrito(); // asegura que se vea siempre actualizado al abrir
  document.getElementById('cart-overlay').classList.remove('hidden');
}

function cerrarCarrito(){
  document.getElementById('cart-overlay').classList.add('hidden');
}

/* Permite cerrar el carrito clickeando el fondo oscuro,
   pero no si el click fue dentro del panel blanco. */
function cerrarCarritoSiEsFondo(event){
  if(event.target.id === 'cart-overlay'){
    cerrarCarrito();
  }
}

/* ============================================================
   3.4 CHECKOUT / MÉTODO DE PAGO
   El modal tiene varios "pasos" (divs) que se muestran de a uno:
   metodo -> tarjeta | qr | efectivo -> exito
   ============================================================ */

/* Abre el modal de checkout, siempre arrancando en el paso "metodo".
   No hace nada si el carrito está vacío (el botón ya viene disabled,
   esto es una segunda barrera de seguridad). */
function abrirCheckout(){
  if(carrito.length === 0) return;

  cerrarCarrito();
  mostrarPasoCheckout('metodo');
  document.getElementById('checkout-overlay').classList.remove('hidden');
}

function cerrarCheckout(){
  document.getElementById('checkout-overlay').classList.add('hidden');
}

/* Cierra el checkout si el click fue en el fondo oscuro (no en el panel) */
function cerrarCheckoutSiEsFondo(event){
  if(event.target.id === 'checkout-overlay'){
    cerrarCheckout();
  }
}

/* Muestra un único paso ('metodo' | 'tarjeta' | 'qr' | 'efectivo' | 'exito')
   y oculta el resto, todos dentro del mismo modal de checkout. */
function mostrarPasoCheckout(paso){
  const pasos = ['metodo', 'tarjeta', 'qr', 'efectivo', 'exito'];
  pasos.forEach(function(nombre){
    document.getElementById('checkout-step-' + nombre).classList.toggle('hidden', nombre !== paso);
  });
}

/* ---- 3.4.1 Pago con tarjeta (formulario ficticio) ------------------ */
function handlePagoTarjeta(event){
  event.preventDefault();

  const numero = document.getElementById('card-numero').value.replace(/\s+/g, '');
  const nombre = document.getElementById('card-nombre').value.trim();
  const cvv    = document.getElementById('card-cvv').value.trim();

  let formularioValido = true;

  const numeroValido = /^\d{12,19}$/.test(numero);
  marcarCampo('field-card-numero', numeroValido);
  if(!numeroValido) formularioValido = false;

  const nombreValido = nombre.length > 0;
  marcarCampo('field-card-nombre', nombreValido);
  if(!nombreValido) formularioValido = false;

  const cvvValido = /^\d{3}$/.test(cvv);
  marcarCampo('field-card-cvv', cvvValido);
  if(!cvvValido) formularioValido = false;

  if(!formularioValido) return false;

  // Solo se usan los últimos 4 dígitos para el comprobante (nunca el número completo)
  const ultimosCuatro = numero.slice(-4);
  finalizarCompra('Tarjeta', 'terminada en **** ' + ultimosCuatro);

  return false;
}

/* ---- 3.4.2 Pago con QR --------------------------------------------- */
function handlePagoQR(){
  finalizarCompra('QR', null);
}

/* ---- 3.4.3 Pago en efectivo ----------------------------------------- */
function handlePagoEfectivo(){
  finalizarCompra('Efectivo', null);
}

/* ---- 3.4.4 Cierre común a los 3 métodos de pago --------------------
   Genera el PDF con una "foto" del carrito ANTES de vaciarlo,
   vacía el carrito, y muestra el paso de éxito. */
function finalizarCompra(metodoPago, detalleMetodo){
  const itemsDeLaOrden = carrito.map(function(item){ return Object.assign({}, item); });
  const totalDeLaOrden = itemsDeLaOrden.reduce(function(acumulado, item){
    return acumulado + (item.price * item.cantidad);
  }, 0);

  generarComprobantePDF(itemsDeLaOrden, totalDeLaOrden, metodoPago, detalleMetodo);

  // Reinicia el carrito: la compra ya quedó "confirmada"
  carrito.length = 0;
  actualizarContadorCarrito();
  renderizarCarrito();

  // Limpia el formulario de tarjeta por si se vuelve a usar el checkout
  const formTarjeta = document.getElementById('form-tarjeta');
  if(formTarjeta) formTarjeta.reset();

  mostrarPasoCheckout('exito');
}

/* ---- 3.4.5 Generación del PDF de la orden de compra (jsPDF) --------- */
function generarComprobantePDF(items, total, metodoPago, detalleMetodo){
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  // Encabezado
  doc.setFontSize(16);
  doc.text('Orden de compra', 14, 20);

  doc.setFontSize(10);
  doc.text('Fecha: ' + new Date().toLocaleString(), 14, 28);
  doc.text('Cliente: ' + (sesionActiva ? sesionActiva.nombre : 'Invitado'), 14, 34);

  let textoMetodo = 'Método de pago: ' + metodoPago;
  if(detalleMetodo) textoMetodo += ' (' + detalleMetodo + ')';
  doc.text(textoMetodo, 14, 40);

  // Encabezado de la tabla de productos
  let y = 52;
  doc.setFontSize(11);
  doc.text('Producto', 14, y);
  doc.text('Cant.', 120, y);
  doc.text('Precio', 145, y);
  doc.text('Subtotal', 172, y);

  y += 4;
  doc.line(14, y, 196, y);
  y += 8;

  // Filas de productos
  doc.setFontSize(10);
  items.forEach(function(item){
    const subtotal = item.price * item.cantidad;
    const nombreCorto = item.title.length > 38 ? item.title.slice(0, 35) + '...' : item.title;

    doc.text(nombreCorto, 14, y);
    doc.text(String(item.cantidad), 122, y);
    doc.text('$' + item.price.toFixed(2), 145, y);
    doc.text('$' + subtotal.toFixed(2), 172, y);

    y += 7;

    // Salto de página si se llena la hoja
    if(y > 270){
      doc.addPage();
      y = 20;
    }
  });

  // Total final
  y += 4;
  doc.line(14, y, 196, y);
  y += 10;
  doc.setFontSize(13);
  doc.text('TOTAL: $' + total.toFixed(2), 14, y);

  doc.save('orden-compra-' + Date.now() + '.pdf');
}

/* ============================================================
   4. LÓGICA DE REGISTRO
   ============================================================ */
function handleRegister(event){
  event.preventDefault(); // Evita el envío real del formulario

  const nombre = document.getElementById('reg-name').value.trim();
  const email  = document.getElementById('reg-email').value.trim();
  const pass   = document.getElementById('reg-pass').value;
  const pass2  = document.getElementById('reg-pass2').value;

  let formularioValido = true;

  // Validación: nombre no vacío
  const nombreValido = nombre.length > 0;
  marcarCampo('field-reg-name', nombreValido);
  if(!nombreValido) formularioValido = false;

  // Validación: formato de email
  const emailValido = esEmailValido(email);
  marcarCampo('field-reg-email', emailValido);
  if(!emailValido) formularioValido = false;

  // Validación: contraseña mínima
  const passValida = pass.length >= 6;
  marcarCampo('field-reg-pass', passValida);
  if(!passValida) formularioValido = false;

  // Validación: coincidencia de contraseñas
  const coincide = pass === pass2 && pass2.length > 0;
  marcarCampo('field-reg-pass2', coincide);
  if(!coincide) formularioValido = false;

  if(!formularioValido){
    mostrarEstado('register-status', 'Revisá los campos marcados en rojo.', 'fail');
    return false;
  }

  // Evita registrar el mismo correo dos veces
  const yaExiste = usuariosRegistrados.some(function(u){ return u.email === email; });
  if(yaExiste){
    mostrarEstado('register-status', 'Ese correo ya está registrado.', 'fail');
    return false;
  }

  // Guarda el usuario en memoria
  usuariosRegistrados.push({ nombre: nombre, email: email, pass: pass });

  mostrarEstado('register-status', 'Cuenta creada con éxito. Ahora podés iniciar sesión.', 'ok');
  document.getElementById('form-register').reset();

  // Lleva al usuario al login luego de un breve instante
  setTimeout(function(){ showPage('login'); }, 1200);

  return false;
}

/* ============================================================
   5. LÓGICA DE LOGIN (valida contra los usuarios registrados)
   ============================================================ */
function handleLogin(event){
  event.preventDefault();

  const email = document.getElementById('log-email').value.trim();
  const pass  = document.getElementById('log-pass').value;

  let formularioValido = true;

  const emailValido = esEmailValido(email);
  marcarCampo('field-log-email', emailValido);
  if(!emailValido) formularioValido = false;

  const passValida = pass.length >= 6;
  marcarCampo('field-log-pass', passValida);
  if(!passValida) formularioValido = false;

  if(!formularioValido){
    mostrarEstado('login-status', 'Revisá los campos marcados en rojo.', 'fail');
    return false;
  }

  // Busca coincidencia entre los usuarios registrados en memoria
  const usuario = usuariosRegistrados.find(function(u){
    return u.email === email && u.pass === pass;
  });

  if(usuario){
    mostrarEstado('login-status', 'Ingreso correcto. Redirigiendo a Inicio...', 'ok');

    activarSesion(usuario); // habilita "Inicio" y "Salir" en el nav

    // Recién acá se desbloquea y se muestra la landing
    setTimeout(function(){ showPage('landing'); }, 800);
  } else {
    mostrarEstado('login-status', 'Correo o contraseña incorrectos, o el usuario no existe.', 'fail');
  }

  return false;
}

/* ============================================================
   6. INICIALIZACIÓN: al cargar, se muestra el login
   (la landing queda bloqueada hasta iniciar sesión)
   ============================================================ */
document.addEventListener('DOMContentLoaded', function(){
  showPage('login');
});
