// auth.js

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInAnonymously,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-auth.js";

import {
  getDatabase,
  ref,
  get,
  child,
  update
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-database.js";

import { enviarVerificacionEmail } from './correo.js';
import { auth, database } from './firebase.js';

// Elementos DOM
const mensajeRegistro = document.getElementById('mensajeRegistro');
const registerContainer = document.getElementById('registerContainer');
const loginContainer = document.getElementById('loginContainer');
const gameContainer = document.getElementById('gameContainer');
const feedback = document.getElementById('feedback');

// Mostrar formulario de login
export function mostrarLogin() {
  registerContainer.style.display = 'none';
  loginContainer.style.display = 'block';
  if (mensajeRegistro) mensajeRegistro.textContent = "";
}

// Mostrar formulario de registro
export function mostrarRegistro() {
  loginContainer.style.display = 'none';
  registerContainer.style.display = 'block';
}

// Registro con correo y código de kit
export async function registrarUsuario() {
  const nombre = document.getElementById('nombre')?.value.trim();
  const email = document.getElementById('email')?.value.trim();
  const password = document.getElementById('password')?.value.trim();
  const codigoKit = document.getElementById('codigoKit')?.value.trim();

  if (!nombre || !email || !password || !codigoKit) {
    if (mensajeRegistro) mensajeRegistro.textContent = "Todos los campos son obligatorios.";
    return;
  }

  try {
    const dbRef = ref(database);
    const snapshot = await get(child(dbRef, `kits/${codigoKit}`));
    const kit = snapshot.val();

    if (!kit || kit.usado) {
      if (mensajeRegistro) mensajeRegistro.textContent = "Código de kit inválido o ya usado.";
      return;
    }

    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const uid = cred.user.uid;

    const userData = {
      nombre,
      email,
      puntosTotales: 0,
      animalesDescubiertos: {},
      ultimaSesion: new Date().toISOString(),
      codigoKit
    };

    const updates = {};
    updates[`usuarios/${uid}`] = userData;
    updates[`kits/${codigoKit}/usado`] = true;
    updates[`kits/${codigoKit}/usuarioAsignado`] = uid;

    await update(ref(database), updates);

    if (mensajeRegistro) mensajeRegistro.textContent = "¡Registro exitoso! Puedes iniciar sesión.";
    await enviarVerificacionEmail(cred.user);
    mostrarLogin();

  } catch (error) {
    if (mensajeRegistro) mensajeRegistro.textContent = "Error al registrar: " + error.message;
    console.error(error);
  }
}

// Inicio de sesión (correo o anónimo)
export async function iniciarSesion() {
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const nombreJugadorInput = document.getElementById('nombreJugador');
  const mensajeLogin = document.getElementById('mensajeLogin');

  const email = emailInput?.value.trim() || "";
  const password = passwordInput?.value.trim() || "";
  const nombreJugador = nombreJugadorInput?.value.trim() || "";

  // Login con correo y contraseña
  if (email && password) {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      window.location.href = 'menu-jugador.html';
    } catch (error) {
      if (mensajeLogin) mensajeLogin.textContent = "Error al iniciar sesión: " + error.message;
      console.error(error);
    }
    return;
  }

  // Login anónimo (si hay nombre)
  if (nombreJugador) {
    try {
      const userCredential = await signInAnonymously(auth);
      const user = userCredential.user;
      const usuarioRef = ref(database, `usuarios/${user.uid}`);
      const snapshot = await get(usuarioRef);

      const updateData = {
        nombre: nombreJugador,
        ultimaSesion: new Date().toISOString()
      };

      if (!snapshot.exists()) {
        updateData.puntosTotales = 0;
        updateData.animalesDescubiertos = {};
      }

      await update(usuarioRef, updateData);
      window.location.href = 'menu.html';

    } catch (error) {
      console.error("Login anónimo falló:", error);
      alert("No se pudo iniciar sesión. Intenta de nuevo.");
    }
    return;
  }

  alert("Por favor, completa los datos para iniciar sesión.");
}

// Escucha de cambios de sesión
onAuthStateChanged(auth, async (user) => {
  if (user) {
    const snapshot = await get(child(ref(database), `usuarios/${user.uid}`));
    const data = snapshot.val();
    if (data) {
      if (feedback) feedback.textContent = `¡Hola ${data.nombre}! Escanea un código QR para comenzar.`;
      if (loginContainer) loginContainer.style.display = 'none';
      if (registerContainer) registerContainer.style.display = 'none';
      if (gameContainer) gameContainer.style.display = 'flex';
    }
  } else {
    if (gameContainer) gameContainer.style.display = 'none';
    if (registerContainer) registerContainer.style.display = 'block';
    if (loginContainer) loginContainer.style.display = 'block';
    if (feedback) feedback.textContent = 'Bienvenido al Zoológico Mágico';
  }
});
