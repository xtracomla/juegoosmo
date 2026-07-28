// Versión corregida del script principal para zoologico.html
// Adaptado para trabajar con formularios separados y no contenedores

// Configuración de Firebase
const firebaseConfig = {
  apiKey: "AIzaSyBTMXFziXEvWyh17t4wEoAenUqwCKdjGGE",
  authDomain: "chatmiguel-dab9b.firebaseapp.com",
  databaseURL: "https://chatmiguel-dab9b-default-rtdb.firebaseio.com",
  projectId: "chatmiguel-dab9b",
  storageBucket: "chatmiguel-dab9b.appspot.com",
  messagingSenderId: "419114138497",
  appId: "1:419114138497:web:f563f02300c7904cd8c680",
  measurementId: "G-2E0ZP0EC1X"
};

// Inicializar Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.database();
const auth = firebase.auth();

// Variables globales
let currentUser = null;
let currentAnimal = null;
let scanningActive = true;
let lastCode = null;
let usedFacts = {};

// Elementos del DOM (solo los necesarios para zoologico.html)
const userNameElement = document.getElementById('userName');
const userPointsElement = document.getElementById('userPoints');
const animalImage = document.getElementById('animalImage');
const animalName = document.getElementById('animalName');
const animalFact = document.getElementById('animalFact');
const feedback = document.getElementById('feedback');
const animalSound = document.getElementById('animalSound');
const correctSound = document.getElementById('correctSound');
const wrongSound = document.getElementById('wrongSound');
const videoElement = document.getElementById('qrVideo');
const canvasElement = document.getElementById('qrCanvas');
const canvasContext = canvasElement.getContext('2d');

// Iniciar el juego cuando se carga la página
window.onload = () => {
  auth.onAuthStateChanged(user => {
    if (user) {
      currentUser = user;
      loadUserData(user.uid);
      startQRScanner();
    } else {
      feedback.textContent = 'No se ha iniciado sesión.';
    }
  });
};

function loadUserData(userId) {
  db.ref(`usuarios/${userId}`).on('value', snapshot => {
    const userData = snapshot.val();
    if (userData) {
      userNameElement.textContent = userData.nombre;
      userPointsElement.textContent = `Puntos: ${userData.puntosTotales || 0}`;
    }
  });
}

function startQRScanner() {
  navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })
    .then(stream => {
      videoElement.srcObject = stream;
      videoElement.setAttribute("playsinline", true);
      return videoElement.play();
    })
    .then(() => {
      requestAnimationFrame(tick);
    })
    .catch(err => {
      console.error("No se pudo acceder a la cámara:", err);
      feedback.textContent = "No se pudo acceder a la cámara. Verifica los permisos.";
      feedback.style.color = "#e74c3c";
    });
}

function tick() {
  if (videoElement.readyState === videoElement.HAVE_ENOUGH_DATA && scanningActive) {
    canvasElement.height = videoElement.videoHeight;
    canvasElement.width = videoElement.videoWidth;
    canvasContext.drawImage(videoElement, 0, 0, canvasElement.width, canvasElement.height);

    const imageData = canvasContext.getImageData(0, 0, canvasElement.width, canvasElement.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: "dontInvert",
    });

    if (code) {
      handleQRCode(code.data);
    }
  }

  if (scanningActive) {
    requestAnimationFrame(tick);
  }
}

// Modifica la función handleQRCode así:
async function handleQRCode(code) {
  try {
    // Validaciones iniciales
    if (!code || !currentUser) return;
    if (code === lastCode) {
      console.log("Mismo código ignorado");
      return;
    }

    // Desactivar escaneo temporalmente
    scanningActive = false;
    lastCode = code;

    // Procesar el código
    const snapshot = await db.ref(`animales/${code}`).once('value');
    const animalData = snapshot.val();

    if (!animalData) {
      throw new Error("Animal no reconocido");
    }

    currentAnimal = { id: code, ...animalData };
    updateUI(animalData);

    // Verificar si es nuevo descubrimiento
    const animalSnapshot = await db.ref(`usuarios/${currentUser.uid}/animalesDescubiertos/${code}`).once('value');
    
    if (!animalSnapshot.exists()) {
      await updateUserData(code, animalData.puntos);
    }

    // Reproducir sonidos
    await Promise.all([
      playAudio(correctSound),
      playAudio(animalSound, currentAnimal.sonido)
    ]);

  } catch (error) {
    console.error("Error:", error);
    showError(error.message);
  } finally {
    // Reactivar el escáner después de un tiempo
    setTimeout(() => {
      lastCode = null; // Limpiar el último código
      scanningActive = true; // Reactivar escaneo
      console.log("Escáner reactivado");
    }, 3000); // 3 segundos de espera
  }
}

// Función auxiliar para actualizar UI
function updateUI(animalData) {
  animalImage.src = animalData.imagen;
  animalName.textContent = `¡Es un ${animalData.nombre}!`;
  showRandomFact();
  feedback.textContent = `¡Correcto! Has encontrado un ${animalData.nombre}`;
  feedback.style.color = "#27ae60";
}

// Función auxiliar para actualizar datos de usuario
async function updateUserData(animalId, points) {
  const updates = {};
  updates[`usuarios/${currentUser.uid}/animalesDescubiertos/${animalId}`] = true;
  
  const pointsSnapshot = await db.ref(`usuarios/${currentUser.uid}/puntosTotales`).once('value');
  const currentPoints = pointsSnapshot.val() || 0;
  updates[`usuarios/${currentUser.uid}/puntosTotales`] = currentPoints + points;
  
  await db.ref().update(updates);
}  

function showRandomFact() {
  if (!currentAnimal || !currentAnimal.datosCuriosos || currentAnimal.datosCuriosos.length === 0) return;

  if (!usedFacts[currentAnimal.id]) usedFacts[currentAnimal.id] = [];
  if (usedFacts[currentAnimal.id].length >= currentAnimal.datosCuriosos.length) usedFacts[currentAnimal.id] = [];

  const availableFacts = currentAnimal.datosCuriosos.filter((_, i) => !usedFacts[currentAnimal.id].includes(i));
  if (availableFacts.length > 0) {
    const randomIndex = Math.floor(Math.random() * availableFacts.length);
    const factIndex = currentAnimal.datosCuriosos.indexOf(availableFacts[randomIndex]);
    animalFact.textContent = availableFacts[randomIndex];
    usedFacts[currentAnimal.id].push(factIndex);
  }
}

function showError(message = "¡Ups! Animal no reconocido. Intenta con otro código QR.") {
  feedback.textContent = message;
  feedback.style.color = "#e74c3c";
  animalImage.style.display = "none";
  wrongSound.play().catch(e => console.error("Error sonido error:", e));
}

function playAudio(audioElement, src) {
  return new Promise((resolve, reject) => {
    if (!audioElement) return reject("Audio no válido");
    if (src) audioElement.src = src;
    audioElement.play().then(resolve).catch(reject);
  });
}

function playSound() {
  if (currentAnimal && currentAnimal.sonido) {
    playAudio(animalSound, currentAnimal.sonido).catch(console.error);
  } else {
    feedback.textContent = "Primero escanea un código QR válido";
    feedback.style.color = "#e74c3c";
  }
}

function showHint() {
  if (currentAnimal) {
    showRandomFact();
  } else {
    feedback.textContent = "Primero escanea un código QR válido";
    feedback.style.color = "#e74c3c";
  }
}

function handleImageError() {
  console.error("Error cargando imagen");
  animalImage.style.display = "none";
  feedback.textContent = "¡Animal encontrado! (Imagen no cargada)";
}