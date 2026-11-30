// --- VARIABLES ---
let x = 0;
let cps = 0;
let rank = "Baker Apprentice";
let sound = true;

let clickSound = document.getElementById("clickSound");

// Giriş yapmış kullanıcının ID'si, adı ve misafir durumu
let userId = null;
let playerName = "Anonymous Baker";
let isGuest = false;

// --- UPSTASH TOKEN AND URL ---
const REDIS_URL = "https://upstash.io";
const REDIS_TOKEN = "AcsXAAIncDIyN2MzZTYyNDEwMzE0MDg4YmMyYjIwNDBjZWE1MjdiMXAyNTIwMjM";

// --- FIREBASE CONFIG ---
const firebaseConfig = {
    apiKey: "AIzaSyAJ6NQsE2Acb9sA5QNL-5EhQ0-Cy5Z5L_M",
    authDomain: "://firebaseapp.com",
    projectId: "cookie-123",
    storageBucket: "cookie-123.firebasestorage.app",
    messagingSenderId: "862197405994",
    appId: "1:862197405994:web:cccf9e57e4279ef4972653"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// --- AUTH BUTONLARI (REGISTER, LOGIN, GUEST, LOGOUT) ---

// 1. REGISTER (YENİ KAYIT)
document.getElementById("btnRegister").onclick = async () => {
    const username = document.getElementById("authUsername").value.trim();
    const errorEl = document.getElementById("errorText");

    if (!username) return errorEl.innerText = "Please enter a username!";
    errorEl.innerText = "Checking username...";

    try {
        const docRef = db.collection("cookie_saves").doc(username);
        const docSnap = await docRef.get();

        if (docSnap.exists) return errorEl.innerText = "Username already taken! Try Login.";

        await docRef.set({
            player_name: username,
            cookies: 0,
            cps: 0
        });

        isGuest = false;
        userId = username;
        playerName = username;
        x = 0;
        cps = 0;

        localStorage.setItem("cookie_username", playerName);
        localStorage.removeItem("guest_cookie");
        document.getElementById("authContainer").style.display = "none";
        initGame();
    } catch (err) {
        console.error("Register error:", err);
        errorEl.innerText = "Could not create account!";
    }
};

// 2. LOGIN (HESABA GİRİŞ)
document.getElementById("btnLogin").onclick = async () => {
    const username = document.getElementById("authUsername").value.trim();
    const errorEl = document.getElementById("errorText");

    if (!username) return errorEl.innerText = "Please enter a username!";
    errorEl.innerText = "Loading...";

    try {
        const docSnap = await db.collection("cookie_saves").doc(username).get();

        if (!docSnap.exists) return errorEl.innerText = "User not found! Please Register first.";

        const data = docSnap.data();
        isGuest = false;
        userId = data.player_name;
        playerName = data.player_name;
        x = data.cookies || 0;
        cps = data.cps || 0;

        localStorage.setItem("cookie_username", playerName);
        localStorage.removeItem("guest_cookie");
        document.getElementById("authContainer").style.display = "none";
        initGame();
    } catch (err) {
        console.error("Login error:", err);
        errorEl.innerText = "Could not connect to database!";
    }
};

function giveMeCookies(amount) {
    amount += x
}

function stillHungry(amount) {
    amount += cps
}

// 3. GUEST (MİSAFİR GİRİŞİ - LocalStorage İLE KAYIT)
document.getElementById("btnGuest").onclick = () => {
    isGuest = true;
    userId = "guest_" + Date.now();

    // Daha önceden kaydedilmiş misafir adı varsa onu kullan, yoksa yenisini oluştur
    let savedGuestName = localStorage.getItem("guest_player_name");
    if (!savedGuestName) {
        savedGuestName = "Anonymous Baker";
        localStorage.setItem("guest_player_name", savedGuestName);
    }
    playerName = savedGuestName;

    // LocalStorage üzerindeki önceki misafir kayıtlarını yükle
    const savedGuest = localStorage.getItem("guest_cookie");
    if (savedGuest) {
        const parsed = JSON.parse(savedGuest);
        x = parsed.x || 0;
        cps = parsed.cps || 0;
    } else {
        x = 0;
        cps = 0;
    }

    localStorage.removeItem("cookie_username"); // Kayıtlı kullanıcı oturumunu temizle
    document.getElementById("authContainer").style.display = "none";
    initGame();
};

// 4. LOGOUT (ÇIKIŞ YAPMA)
document.getElementById("btnLogout").onclick = async () => {
    if (!confirm("Are you sure you want to logout?")) return;

    if (gameInterval) clearInterval(gameInterval);

    // Sadece kayıtlı kullanıcı oturumunu temizle
    localStorage.removeItem("cookie_username");
    localStorage.removeItem("guest_cookie");

    isGuest = false;
    userId = null;
    playerName = "Anonymous Baker";
    x = 0;
    cps = 0;

    const authContainer = document.getElementById("authContainer");
    if (authContainer) {
        authContainer.style.display = "flex";
    }
};

// --- OYUN BAŞLANGICI VE DÖNGÜSÜ ---

let gameInterval = null;

async function initGame() {
    if (gameInterval) clearInterval(gameInterval);

    if (!isGuest) {
        await loadGameFromCloud();
    }

    updateUI();

    // Her saniye çalışan ana döngü
    gameInterval = setInterval(() => {
        x += cps;
        updateUI();
        rankControl1();
        saveGame();
        saveGameToCloud();
    }, 1000);
}

function updateUI() {
    // Format: x.toLocaleString('en-US')
    document.getElementById("demo").innerHTML = x;
    document.getElementById("cpsDisplay").innerHTML = cps;
    document.getElementById("rankDisplay").innerHTML = rank;
    if (document.getElementById("degisken")) document.getElementById("degisken").innerHTML = x;
}

// --- VERİ KAYDETME (FIREBASE VEYA LOCALSTORAGE) ---

function saveGame() {
    if (isGuest) {
        // Misafir verisini LocalStorage'a kaydet
        const guestData = { x: x, cps: cps };
        localStorage.setItem("guest_cookie", JSON.stringify(guestData));
    } else {
        // Kayıtlı kullanıcı verisini Cloud'a kaydet
        saveGameToCloud();
        saveScoreToGlobal(playerName);
    }
}

async function saveGameToCloud() {
    if (isGuest || !userId || userId.length >= 36) return;

    try {
        await db.collection("cookie_saves").doc(playerName).set({
            player_name: playerName,
            cookies: x,
            cps: cps
        }, { merge: true });
    } catch (err) {
        console.error("Save error:", err);
    }
}

async function loadGameFromCloud() {
    if (isGuest || !userId || userId.length >= 36) return;

    try {
        const docSnap = await db.collection("cookie_saves").doc(playerName).get();

        if (docSnap.exists) {
            const data = docSnap.data();
            x = data.cookies || 0;
            cps = data.cps || 0;
            console.log("Data loaded from cloud!");
        }
    } catch (err) {
        console.error("Load error:", err);
    }
}

// --- MAĞAZA (SHOP) FONKSİYONLARI ---

function buyItem(cost, cpsIncrease) {
    if (x >= cost) {
        x -= cost;
        cps += cpsIncrease;
        updateUI();
        saveGame();
    } else {
        alert("Not enough cookies!");
    }
}

function buy1() { buyItem(100, 1); }
function buy10() { buyItem(1000, 10); }
function buy100() { buyItem(10000, 100); }
function buy1000() { buyItem(100000, 1000); }
function buy10000() { buyItem(1000000, 10000); }
function buy100000() { buyItem(10000000, 100000); }

function rankControl1() {
    if (x >= 0 && x < 10000) rank = "Baker Apprentice";
    else if (x >= 10000 && x < 100000) rank = "Baker";
    else if (x >= 100000 && x < 1000000) rank = "Cookie Fabricator";
    else if (x >= 1000000 && x < 10000000) rank = "Master Chef";
    else if (x >= 10000000 && x < 100000000) rank = "Cookie King";
    else if (x >= 100000000 && x < 1000000000) rank = "Cookie Emperor";
    else if (x >= 1000000000) rank = "Cookieworld Ruler";

    if (x >= 100000000000) rank = "Cookie God";
}

// --- REDIS UPSTASH SKOR TABLOSU (MİSAFİR ENGELİ EKLENDİ) ---

async function saveScoreToGlobal(nameToRemove = null) {
    // 1. MİSAFİR KONTROLÜ: Misafirler liderlik tablosuna erişemez
    if (isGuest) {
        alert("Guests cannot participate in the global leaderboard! Please create an account.");
        return;
    }

    if (!playerName || !userId || userId.length >= 36) return;
    const score = parseInt(x);
    if (isNaN(score)) return;

    try {
        // Önce mevcut listeyi çek
        const getRes = await fetch(`${REDIS_URL}/get/leaderboard`, {
            headers: { Authorization: `Bearer ${REDIS_TOKEN}` }
        });
        const getData = await getRes.json();
        let data = getData.result ? JSON.parse(getData.result) : [];

        // İsim değiştirildiyse eski ismi listeden sil
        if (nameToRemove) {
            data = data.filter(item => item.name !== nameToRemove);
        }

        // Mevcut oyuncuyu güncelle veya ekle
        data = data.filter(item => item.name !== playerName);
        data.push({ name: playerName, score: score });
        data.sort((a, b) => b.score - a.score);
        data = data.slice(0, 100);

        // Güncellenmiş listeyi kaydet
        await fetch(`${REDIS_URL}/set/leaderboard`, {
            method: "POST",
            headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
            body: JSON.stringify(data)
        });
    } catch (err) {
        console.error("Leaderboard error:", err);
    }
}

// --- OYUN İÇİ AKSİYONLAR VE BUTONLAR ---

function c() {
    x++;
    if (sound) sound.play();
    updateUI();
    rankControl1();
    saveGame();
}

document.getElementById("goldenBtn").onclick = function () {
    var randomIncrease = Math.floor(Math.random() * 100) + 1;
    x += randomIncrease;
    if (sound) sound.play();
    updateUI();
    saveGame();
};

function r() {
    if (confirm("Do you want to reset everything?")) {
        x = 0;
        cps = 0;
        updateUI();
        rankControl1();
        saveGame();
    }
}

function f() {
    alert("The chocolate cookie gives you 1. The fortune cookie gives between -50 and 50 random. Good luck!");
}

function tummyGoster() {
    const body = document.body;
    const button = document.getElementById("temaButon");
    body.classList.toggle("dark-mode");
    if (body.classList.contains("dark-mode")) {
    button.innerHTML = "☀️ Light Mode";
    } else {
    button.innerHTML = "🌙 Dark Mode";
    }
    }
    window.onbeforeunload = function () {
    saveGame();
    };
    // --- OTOMATİK OTURUM KONTROLÜ (SAYFA YENİLENİNCE ÇIKIŞ YAPMAZ) ---
    async function checkActiveSession() {
    const savedUser = localStorage.getItem("cookie_username");
    const savedGuest = localStorage.getItem("guest_cookie");
    // 1. Kayıtlı kullanıcı oturumu varsa
    if (savedUser) {
    try {
    const docSnap = await db.collection("cookie_saves").doc(savedUser).get();
    if (docSnap.exists) {
    const data = docSnap.data();
    isGuest = false;
    userId = data.player_name;
    playerName = data.player_name;
    x = data.cookies || 0;
    cps = data.cps || 0;
    document.getElementById("authContainer").style.display = "none";
    initGame();
    return;
    }
    } catch (err) {
    console.error("Auto login error:", err);
    }
    }
    // 2. Misafir oturumu varsa (Sayfa yenilense bile misafir kalır)
    if (savedGuest) {
    isGuest = true;
    userId = "guest_session";
    playerName = localStorage.getItem("guest_player_name") || "Guest_Player";
    x = parseInt(localStorage.getItem("guest_cookie")) || 0;
    cps = parseInt(localStorage.getItem("guest_cps")) || 0;
    document.getElementById("authContainer").style.display = "none";
    initGame();
    return;
    }
    // Hiçbiri yoksa giriş ekranını göster
    document.getElementById("authContainer").style.display = "flex";
}
checkActiveSession();
