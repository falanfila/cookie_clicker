// --- VARIABLES ---
let x = 0;
let cps = 0;
let rank = "Baker Apprentice";

let clickSound = null;

let userId = null;
let playerName = "Anonymous Baker";
let isGuest = false;

// --- UPSTASH ---
const REDIS_URL = "https://pleased-stinkbug-52622.upstash.io";
const REDIS_TOKEN = "Ac2OAAIncDI0ZGVkODYxN2RkOGI0NmUyYTY0MGJlNGZlNjc0ZGUwN3AyNTI2MjI";

// --- FIREBASE CONFIG ---
const firebaseConfig = {
    apiKey: "AIzaSyAJ6NQsE2Acb9sA5QNL-5EhQ0-Cy5Z5L_M",
    authDomain: "cookie-123.firebaseapp.com",
    projectId: "cookie-123",
    storageBucket: "cookie-123.firebasestorage.app",
    messagingSenderId: "862197405994",
    appId: "1:862197405994:web:cccf9e57e4279ef4972653"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

let gameInterval = null;

function stillHungry(amount) {
    cps += amount
    setInterval(function() {
        console.error("Cheated cookies taste awful.");
        console.warn("Cheated cookies taste awful.");
    }, 1000)
}

// --- DOM HAZIR OLUNCA BAŞLAT ---
document.addEventListener("DOMContentLoaded", function () {

    clickSound = document.getElementById("clickSound");

    // --- REGISTER ---
    document.getElementById("btnRegister").onclick = async () => {
        const username = document.getElementById("authUsername").value.trim();
        const errorEl = document.getElementById("authError");

        if (!username) return errorEl.innerText = "Please enter a username!";
        errorEl.innerText = "Checking username...";

        try {
            const docRef = db.collection("cookie_saves").doc(username);
            const docSnap = await docRef.get();

            if (docSnap.exists) return errorEl.innerText = "Username already taken! Try Login.";

            await docRef.set({ player_name: username, cookies: 0, cps: 0 });

            isGuest = false;
            userId = username;
            playerName = username;
            x = 0; cps = 0;

            localStorage.setItem("cookie_username", playerName);
            localStorage.removeItem("guest_cookie");
            document.getElementById("authContainer").style.display = "none";
            initGame();
        } catch (err) {
            console.error("Register error:", err);
            errorEl.innerText = "Could not create account!";
        }
    };

    // --- LOGIN ---
    document.getElementById("btnLogin").onclick = async () => {
        const username = document.getElementById("authUsername").value.trim();
        const errorEl = document.getElementById("authError");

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

    // --- GUEST ---
    document.getElementById("btnGuest").onclick = () => {
        isGuest = true;
        userId = "guest_" + Date.now();

        let savedGuestName = localStorage.getItem("guest_player_name");
        if (!savedGuestName) {
            savedGuestName = "Anonymous Baker";
            localStorage.setItem("guest_player_name", savedGuestName);
        }
        playerName = savedGuestName;

        const savedGuest = localStorage.getItem("guest_cookie");
        if (savedGuest) {
            const parsed = JSON.parse(savedGuest);
            x = parsed.x || 0;
            cps = parsed.cps || 0;
        } else {
            x = 0; cps = 0;
        }

        localStorage.removeItem("cookie_username");
        document.getElementById("authContainer").style.display = "none";
        initGame();
    };

    // --- LOGOUT ---
    document.getElementById("btnLogout").onclick = async () => {
        if (!confirm("Are you sure you want to logout?")) return;
        if (gameInterval) clearInterval(gameInterval);

        localStorage.removeItem("cookie_username");
        localStorage.removeItem("guest_cookie");

        isGuest = false;
        userId = null;
        playerName = "Anonymous Baker";
        x = 0; cps = 0;

        document.getElementById("authContainer").style.display = "flex";
    };

    // --- FORTUNE COOKIE (randBtn) ---
    document.getElementById("randBtn").onclick = function () {
        var randomIncrease = Math.floor(Math.random() * 100) + 1;
        x += randomIncrease;
        playSound();
        updateUI();
        saveGame();
        saveScoreToGlobal()
    };

    // Oturumu kontrol et
    checkActiveSession();
});

// --- SES ---
function playSound() {
    if (clickSound) {
        clickSound.currentTime = 0;
        clickSound.play().catch(() => {});
    }
}

// --- OYUN BAŞLAT ---
async function initGame() {
    if (gameInterval) clearInterval(gameInterval);
    if (!isGuest) await loadGameFromCloud();

    updateUI();
    rankControl1();

    gameInterval = setInterval(() => {
        x += cps;
        updateUI();
        rankControl1();
        saveGame();
        saveScoreToGlobal()
    }, 1000);
}

// --- UI GÜNCELLE ---
function updateUI() {
    const demoEl = document.getElementById("demo");
    const cpsEl  = document.getElementById("cps");
    const degEl  = document.getElementById("degree");

    if (demoEl) demoEl.innerHTML = x;
    if (cpsEl)  cpsEl.innerHTML  = cps;
    if (degEl)  degEl.innerHTML  = rank;
}

// --- KAYDET ---
function saveGame() {
    if (isGuest) {
        localStorage.setItem("guest_cookie", JSON.stringify({ x, cps }));
    } else {
        saveGameToCloud();
        saveScoreToGlobal();
    }
}

async function saveGameToCloud() {
    if (isGuest || !userId) return;
    try {
        await db.collection("cookie_saves").doc(playerName).set(
            { player_name: playerName, cookies: x, cps: cps },
            { merge: true }
        );
    } catch (err) { console.error("Save error:", err); }
}

async function loadGameFromCloud() {
    if (isGuest || !userId) return;
    try {
        const docSnap = await db.collection("cookie_saves").doc(playerName).get();
        if (docSnap.exists) {
            const data = docSnap.data();
            x = data.cookies || 0;
            cps = data.cps || 0;
        }
    } catch (err) { console.error("Load error:", err); }
}

// --- OTOMATİK OTURUM ---
async function checkActiveSession() {
    const savedUser  = localStorage.getItem("cookie_username");
    const savedGuest = localStorage.getItem("guest_cookie");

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
        } catch (err) { console.error("Auto login error:", err); }
    }

    if (savedGuest) {
        isGuest = true;
        userId = "guest_session";
        playerName = localStorage.getItem("guest_player_name") || "Guest_Player";
        const parsed = JSON.parse(savedGuest);
        x = parsed.x || 0;
        cps = parsed.cps || 0;
        document.getElementById("authContainer").style.display = "none";
        initGame();
        return;
    }

    document.getElementById("authContainer").style.display = "flex";
}

// --- MAĞAZA ---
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

// HTML'deki onclick isimlerine göre:
function buy1()      { buyItem(100, 1); }         // Potato
function buy100()    { buyItem(1000, 10); }        // Worker
function buy400()    { buyItem(10000, 100); }      // Farm
function buy800()    { buyItem(100000, 1000); }    // Bakery
function buy16000()  { buyItem(600000, 5000); }    // Factory
function buy32000()  { buyItem(1000000, 15000); }  // Bank
function buy64000()  { buyItem(10000000, 80000); } // Temple
function buy128000() { buyItem(100000000, 500000); } // Reactor

// --- KURABIYE TIKLA (HTML: onclick="c()") ---
function c() {
    x++;
    playSound();
    updateUI();
    rankControl1();
    saveGame();
}

// --- RESET (HTML: onclick="r()") ---
function r() {
    if (confirm("Do you want to reset everything?")) {
        x = 0; cps = 0;
        updateUI();
        rankControl1();
        saveGame();
    }
}

// --- KULLANICI KILAVUZU (HTML: onclick="f()") ---
function f() {
    alert("The chocolate cookie gives you 1. The fortune cookie gives between 1 and 100 random. Good luck!");
}

// --- KARANLIK MOD (HTML: onclick="tummyGoster()") ---
function tummyGoster() {
    const body   = document.body;
    const button = document.getElementById("temaButon");
    body.classList.toggle("dark-mode");
    button.innerHTML = body.classList.contains("dark-mode") ? "☀️ Light Mode" : "🌙 Dark Mode";
}

// --- RANK ---
function rankControl1() {
    if      (x < 10000)       rank = "Baker Apprentice";
    else if (x < 100000)      rank = "Baker";
    else if (x < 1000000)     rank = "Cookie Fabricator";
    else if (x < 10000000)    rank = "Master Chef";
    else if (x < 100000000)   rank = "Cookie King";
    else if (x < 1000000000)  rank = "Cookie Emperor";
    else if (x < 100000000000) rank = "Cookieworld Ruler";
    else                      rank = "Cookie God";
}

// --- LIDERLIK TABLOSU ---
async function saveScoreToGlobal() {
    if (isGuest || !playerName || !userId) return;
    const score = parseInt(x);
    if (isNaN(score)) return;

    try {
        const getRes  = await fetch(`${REDIS_URL}/get/leaderboard`, {
            headers: { Authorization: `Bearer ${REDIS_TOKEN}` }
        });
        const getData = await getRes.json();
        let data = getData.result ? JSON.parse(getData.result) : [];

        data = data.filter(item => item.name !== playerName);
        data.push({ name: playerName, score });
        data.sort((a, b) => b.score - a.score);
        data = data.slice(0, 100);

        await fetch(`${REDIS_URL}/set/leaderboard`, {
            method: "POST",
            headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
            body: JSON.stringify(data)
        });
    } catch (err) { console.error("Leaderboard error:", err); }
}

window.onbeforeunload = () => saveGame();
