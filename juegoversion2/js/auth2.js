// auth.js
import {
  ref,
  get,
  child,
  update
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-database.js";

import {
  auth,
  database
} from './firebase.js';

import {
  enviarVerificacionEmail
} from './correo.js';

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
  mensajeRegistro.textContent = '';
}

// Mostrar formulario de registro
export function mostrarRegistro() {
  loginContainer.style.display = 'none';
  registerContainer.style.display = 'block';
  mensajeRegistro.textContent = '';
}

// Registrar nuevo usuario con código de kit
export async function registrarUsuario() {
  const nombre = document.getElementById('nombre').value.trim();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value.trim();
  const codigoKit = document.getElementById('codigoKit').value.trim();

  if (!nombre || !email || !password || !codigoKit) {
    mensajeRegistro.textContent = 'Todos los campos son obligatorios.';
    return;
  }

  try {
    const dbRef = ref(database);
    const kitSnapshot = await get(child(dbRef, `kits/${codigoKit}`));
    const kit = kitSnapshot.val();

    if (!kit || kit.usado) {
      mensajeRegistro.textContent = 'Código de kit inválido o ya usado.';
      return;
    }

    const cred = await auth.createUserWithEmailAndPassword(email, password);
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

    await enviarVerificacionEmail(cred.user);

    mensajeRegistro.textContent = '¡Registro exitoso! Puedes iniciar sesión.';
    mostrarLogin();

  } catch (error) {
    mensajeRegistro.textContent = 'Error al registrar: ' + error.message;
  }
}

// Iniciar sesión
export async function iniciarSesion() {
  const email = document.getElementById('nombreJugador')?.value.trim();
  const password = document.getElementById('passwordLogin')?.value.trim();

  if (email && password) {
    try {
      await auth.signInWithEmailAndPassword(email, password);
      loginContainer.style.display = 'none';
      gameContainer.style.display = 'flex';
    } catch (error) {
      alert("Error al iniciar sesión: " + error.message);
    }
  } else if (email && !password) {
    // Ingreso anónimo con solo nombre
    try {
      await auth.signInAnonymously();
      const user = auth.currentUser;
      const usuarioRef = ref(database, `usuarios/${user.uid}`);

      const snapshot = await get(usuarioRef);
      if (!snapshot.exists()) {
        await update(usuarioRef, {
          nombre: email,
          puntosTotales: 0,
          animalesDescubiertos: {},
          ultimaSesion: new Date().toISOString()
        });
      }

      loginContainer.style.display = 'none';
      gameContainer.style.display = 'flex';
      feedback.textContent = `¡Hola ${email}! Escanea un código QR para comenzar.`;

    } catch (error) {
      alert("No se pudo iniciar sesión anónimamente.");
      console.error(error);
    }
  } else {
    alert("Por favor, ingresa tus datos.");
  }
}

// Estado de sesión
auth.onAuthStateChanged(async (user) => {
  if (user) {
    const snapshot = await get(child(ref(database), `usuarios/${user.uid}`));
    const data = snapshot.val();

    if (data) {
      feedback.textContent = `¡Hola ${data.nombre}! Escanea un código QR para comenzar.`;
      loginContainer.style.display = 'none';
      registerContainer.style.display = 'none';
      gameContainer.style.display = 'flex';
    }
  } else {
    gameContainer.style.display = 'none';
    registerContainer.style.display = 'block';
    loginContainer.style.display = 'block';
    feedback.textContent = 'Bienvenido al Zoológico Mágico';
  }
});
