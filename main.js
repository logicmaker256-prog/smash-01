import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// UI要素の取得
const startScreen = document.getElementById('start-screen');
const btnStart = document.getElementById('btn-start');
const fileP1 = document.getElementById('file-p1');
const fileCPU = document.getElementById('file-cpu');
const fileBG = document.getElementById('file-bg'); // ★ 背景ファイル
const lblP1 = document.getElementById('lbl-p1');
const lblCPU = document.getElementById('lbl-cpu');
const lblBG = document.getElementById('lbl-bg');   // ★ 背景ラベル

const canvasContainer = document.getElementById('canvas-container');
const gameUI = document.getElementById('game-ui');
const damageUI = document.getElementById('damage-ui');
const loading = document.getElementById('loading');
const textP1Percent = document.getElementById('p1-percent');
const textCPUPercent = document.getElementById('cpu-percent');

// カウントダウン・勝敗用の設定
let gameStarted = false; 
let isGameOver = false;

// カウントダウンUI
const countdownOverlay = document.createElement('div');
countdownOverlay.style.position = 'absolute';
countdownOverlay.style.top = '50%';
countdownOverlay.style.left = '50%';
countdownOverlay.style.transform = 'translate(-50%, -50%)';
countdownOverlay.style.fontFamily = 'Impact, sans-serif';
countdownOverlay.style.fontSize = '120px';
countdownOverlay.style.fontWeight = 'bold';
countdownOverlay.style.color = '#ffeb3b';
countdownOverlay.style.textShadow = '4px 4px 0px #000, -2px -2px 0px #000, 2px -2px 0px #000, -2px 2px 0px #000';
countdownOverlay.style.zIndex = '100';
countdownOverlay.style.pointerEvents = 'none';
countdownOverlay.style.display = 'none';
document.body.appendChild(countdownOverlay);

// リザルトUI
const resultOverlay = document.createElement('div');
resultOverlay.style.position = 'absolute';
resultOverlay.style.top = '50%';
resultOverlay.style.left = '50%';
resultOverlay.style.transform = 'translate(-50%, -50%)';
resultOverlay.style.fontFamily = 'Impact, sans-serif';
resultOverlay.style.textAlign = 'center';
resultOverlay.style.textShadow = '4px 4px 0px #000, -2px -2px 0px #000, 2px -2px 0px #000, -2px 2px 0px #000';
resultOverlay.style.zIndex = '100';
resultOverlay.style.display = 'none';
document.body.appendChild(resultOverlay);

const styleTag = document.createElement('style');
styleTag.innerHTML = `
@keyframes countPop {
    0% { transform: translate(-50%, -50%) scale(0); opacity: 0; }
    15% { transform: translate(-50%, -50%) scale(1.4); opacity: 1; }
    25% { transform: translate(-50%, -50%) scale(1.0); opacity: 1; }
    80% { transform: translate(-50%, -50%) scale(1.0); opacity: 1; }
    100% { transform: translate(-50%, -50%) scale(0.8); opacity: 0; }
}
.count-animate { animation: countPop 0.95s ease-out forwards; }
@keyframes winPop {
    0% { transform: scale(0); opacity: 0; }
    60% { transform: scale(1.2); opacity: 1; }
    100% { transform: scale(1.0); opacity: 1; }
}
`;
document.head.appendChild(styleTag);

function startCountdown() {
    countdownOverlay.style.display = 'block';
    const sequence = ['3', '2', '1', 'GO!'];
    let index = 0;

    function showNext() {
        if (index < sequence.length) {
            countdownOverlay.innerText = sequence[index];
            if (sequence[index] === 'GO!') {
                countdownOverlay.style.color = '#ff3333';
                gameStarted = true; 
            } else {
                countdownOverlay.style.color = '#ffeb3b'; 
            }
            countdownOverlay.classList.remove('count-animate');
            void countdownOverlay.offsetWidth; 
            countdownOverlay.classList.add('count-animate');
            index++;
            setTimeout(showNext, 1000); 
        } else {
            countdownOverlay.style.display = 'none'; 
        }
    }
    showNext();
}

function endGame(message, color) {
    if (isGameOver) return;
    isGameOver = true;
    gameStarted = false; 
    
    resultOverlay.innerHTML = `
        <div style="font-size: 80px; color: ${color}; margin-bottom: 20px; animation: winPop 0.6s ease-out forwards;">${message}</div>
        <button id="btn-rematch" style="font-size: 24px; padding: 12px 40px; font-family: Impact, sans-serif; cursor: pointer; border-radius: 8px; border: 4px solid #000; background: #ffeb3b; color: #000; box-shadow: 4px 4px 0px #000; transition: transform 0.1s; animation: winPop 0.8s ease-out forwards;">REMATCH</button>
    `;
    resultOverlay.style.display = 'block';

    const btnRematch = document.getElementById('btn-rematch');
    btnRematch.addEventListener('pointerdown', () => btnRematch.style.transform = 'scale(0.9)');
    btnRematch.addEventListener('pointerup', () => location.reload()); 
}

let p1File = null;
let cpuFile = null;
let bgFile = null; // ★ 背景ファイル保持用

function checkFiles() {
    // 1PとCPUが選ばれていればスタート可能（背景は任意）
    if (p1File && cpuFile) btnStart.style.display = 'block';
}

fileP1.addEventListener('change', (e) => {
    if (e.target.files[0]) {
        p1File = e.target.files[0];
        lblP1.classList.add('selected');
        lblP1.innerHTML = '1P: ' + p1File.name;
        checkFiles();
    }
});

fileCPU.addEventListener('change', (e) => {
    if (e.target.files[0]) {
        cpuFile = e.target.files[0];
        lblCPU.classList.add('selected');
        lblCPU.innerHTML = 'CPU: ' + cpuFile.name;
        checkFiles();
    }
});

// ★ 背景画像が選択されたときの処理
fileBG.addEventListener('change', (e) => {
    if (e.target.files[0]) {
        bgFile = e.target.files[0];
        lblBG.classList.add('selected');
        lblBG.innerHTML = '背景: ' + bgFile.name;
    }
});

const scene = new THREE.Scene();
// ★ カスタム背景がくっきり見えるように Fog（霧）を削除しました

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 12); 

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); // alpha: trueで背景が透過します
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); 
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace; 
canvasContainer.appendChild(renderer.domElement);

const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
scene.add(ambientLight);
const dirLight = new THREE.DirectionalLight(0xffffff, 2.5);
dirLight.position.set(5, 10, 7);
dirLight.castShadow = true;
dirLight.shadow.camera.left = -12;
dirLight.shadow.camera.right = 12;
dirLight.shadow.camera.top = 10;
dirLight.shadow.camera.bottom = -10;
dirLight.shadow.mapSize.width = 1024;
dirLight.shadow.mapSize.height = 1024;
scene.add(dirLight);

// ==========================================
// ステージと空中足場（プラットフォーム）の作成
// ==========================================
const platforms = [];

// 1. メインステージ
const stageWidth = 24;
const stageGeometry = new THREE.BoxGeometry(stageWidth, 2, 6);
const stageMaterial = new THREE.MeshStandardMaterial({ color: 0x7cb342, roughness: 0.9 });
const mainStage = new THREE.Mesh(stageGeometry, stageMaterial);
mainStage.position.y = -1;
mainStage.receiveShadow = true;
scene.add(mainStage);
platforms.push({ x: 0, y: 0, halfWidth: stageWidth / 2 });

// 2. 空中足場（左右に2カ所）
const platWidth = 6;
const platGeometry = new THREE.BoxGeometry(platWidth, 0.4, 4);
const platMaterial = new THREE.MeshStandardMaterial({ color: 0x8bc34a, roughness: 0.8 });

const platLeft = new THREE.Mesh(platGeometry, platMaterial);
platLeft.position.set(-6, 3.8, 0); 
platLeft.receiveShadow = true;
platLeft.castShadow = true;
scene.add(platLeft);
platforms.push({ x: -6, y: 4, halfWidth: platWidth / 2 });

const platRight = new THREE.Mesh(platGeometry, platMaterial);
platRight.position.set(6, 3.8, 0); 
platRight.receiveShadow = true;
platRight.castShadow = true;
scene.add(platRight);
platforms.push({ x: 6, y: 4, halfWidth: platWidth / 2 });
// ==========================================

class Fighter {
    constructor(startX, isCPU) {
        this.x = startX;
        this.y = 10; 
        this.vy = 0;
        this.vx = 0; 
        this.isGrounded = false;
        this.facing = isCPU ? -1 : 1;
        this.speed = 7.0;
        this.jumpPower = 13.0;
        this.gravity = 28.0;
        
        this.canDoubleJump = true; 
        
        this.isPunching = false;
        this.punchTimer = 0;
        this.punchDuration = 0.3;
        this.hasHit = false; 
        
        this.damage = 0; 
        this.stocks = 3; 
        this.isDead = false; 
        
        this.model = null;
        this.footOffset = 0;
        this.isCPU = isCPU;

        const effectGeo = new THREE.SphereGeometry(0.7, 16, 16);
        const effectMat = new THREE.MeshBasicMaterial({ 
            color: isCPU ? 0xff3333 : 0x33aaff, 
            transparent: true, 
            opacity: 0.8 
        });
        this.punchEffect = new THREE.Mesh(effectGeo, effectMat);
        this.punchEffect.visible = false; 
        scene.add(this.punchEffect);
    }
}

const p1 = new Fighter(-6, false);
const cpu = new Fighter(6, true);

const keys = { left: false, right: false };
const clock = new THREE.Clock();

function bindTouch(id, keyName) {
    const btn = document.getElementById(id);
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); keys[keyName] = true; });
    btn.addEventListener('pointerup', (e) => { e.preventDefault(); keys[keyName] = false; });
    btn.addEventListener('pointerleave', (e) => { e.preventDefault(); keys[keyName] = false; });
}
bindTouch('btn-left', 'left');
bindTouch('btn-right', 'right');

document.getElementById('btn-jump').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!gameStarted || isGameOver || p1.isDead) return; 

    if (p1.isGrounded && !p1.isPunching) {
        p1.vy = p1.jumpPower; 
        p1.isGrounded = false; 
    } else if (!p1.isGrounded && p1.canDoubleJump && !p1.isPunching) {
        p1.vy = p1.jumpPower; 
        p1.canDoubleJump = false; 
    }
});

document.getElementById('btn-attack').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!gameStarted || isGameOver || p1.isDead) return; 
    if (!p1.isPunching && p1.model) { p1.isPunching = true; p1.punchTimer = 0; p1.hasHit = false; }
});

function loadFighterModel(file, fighter, onComplete) {
    const loader = new GLTFLoader();
    loader.load(URL.createObjectURL(file), function (gltf) {
        fighter.model = gltf.scene;
        fighter.model.scale.set(0.25, 0.25, 0.25); 
        scene.add(fighter.model);

        const box = new THREE.Box3().setFromObject(fighter.model);
        fighter.footOffset = -box.min.y;

        fighter.model.traverse(function (object) {
            if (object.isMesh) {
                object.castShadow = true;
                object.receiveShadow = true;
                if (object.material.map) object.material.map.colorSpace = THREE.SRGBColorSpace;
            }
        });
        onComplete();
    });
}

btnStart.addEventListener('click', () => {
    startScreen.style.display = 'none';
    loading.style.display = 'block';

    // ★ 選んだ背景画像がある場合、画面全体（body）の背景に設定する
    if (bgFile) {
        const bgURL = URL.createObjectURL(bgFile);
        document.body.style.backgroundImage = `url(${bgURL})`;
        document.body.style.backgroundSize = 'cover'; // 画面全体に綺麗に広げる
        document.body.style.backgroundPosition = 'center'; // 中央揃え
        document.body.style.backgroundRepeat = 'no-repeat';
    }

    let loadedCount = 0;
    const checkLoad = () => {
        loadedCount++;
        if (loadedCount === 2) {
            loading.style.display = 'none';
            canvasContainer.style.display = 'block';
            gameUI.style.display = 'block';
            damageUI.style.display = 'flex';
            
            updateDamageUI(); 
            onWindowResize();
            startCountdown();
        }
    };
    loadFighterModel(p1File, p1, checkLoad);
    loadFighterModel(cpuFile, cpu, checkLoad);
});

function updateDamageUI() {
    const p1Hearts = '❤️'.repeat(Math.max(0, p1.stocks));
    textP1Percent.innerHTML = Math.floor(p1.damage) + '%<br><span style="font-size: 20px; text-shadow: none;">' + p1Hearts + '</span>';
    textP1Percent.style.color = p1.damage > 100 ? '#ff3333' : (p1.damage > 50 ? '#ffaa00' : '#ffffff');
    
    const cpuHearts = '❤️'.repeat(Math.max(0, cpu.stocks));
    textCPUPercent.innerHTML = Math.floor(cpu.damage) + '%<br><span style="font-size: 20px; text-shadow: none;">' + cpuHearts + '</span>';
    textCPUPercent.style.color = cpu.damage > 100 ? '#ff3333' : (cpu.damage > 50 ? '#ffaa00' : '#ffffff');
}

function checkAttack(attacker, defender) {
    if (attacker.isDead || defender.isDead) return; 

    if (attacker.isPunching && !attacker.hasHit) {
        const p = attacker.punchTimer / attacker.punchDuration;
        if (p > 0.2 && p < 0.6) {
            const distX = defender.x - attacker.x;
            const distY = Math.abs(defender.y - attacker.y);
            if (Math.abs(distX) < 2.5 && distY < 3.0 && Math.sign(distX) === attacker.facing) {
                attacker.hasHit = true; 
                defender.damage += 12;
                updateDamageUI();

                const knockbackForce = 6 + (defender.damage * 0.15);
                defender.vx = attacker.facing * knockbackForce; 
                defender.vy = knockbackForce * 0.5; 
                defender.isGrounded = false;
                defender.isPunching = false; 
            }
        }
    }
}

// メインループ
function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.1);

    if (p1.model && cpu.model) {
        if (gameStarted && !isGameOver && !p1.isPunching && !p1.isDead) {
            if (keys.left) { p1.x -= p1.speed * delta; p1.facing = -1; }
            if (keys.right) { p1.x += p1.speed * delta; p1.facing = 1; }
        }

        if (gameStarted && !isGameOver && !cpu.isPunching && Math.abs(cpu.vx) < 2.0 && !cpu.isDead) {
            const distToP1 = p1.x - cpu.x;
            if (Math.abs(distToP1) > 2.0) {
                cpu.x += Math.sign(distToP1) * (cpu.speed * 0.7) * delta; 
                cpu.facing = Math.sign(distToP1);
            } else {
                if (Math.random() < 0.05 && cpu.isGrounded) {
                    cpu.isPunching = true; cpu.punchTimer = 0; cpu.hasHit = false; cpu.facing = Math.sign(distToP1); 
                }
            }
        }
        
        if (gameStarted && !isGameOver && !cpu.isGrounded && cpu.y < 0 && cpu.vy < 0 && !cpu.isDead) { 
            if (cpu.canDoubleJump) {
                cpu.vy = cpu.jumpPower; 
                cpu.canDoubleJump = false; 
            }
        }

        [p1, cpu].forEach(fighter => {
            if (fighter.isDead) return; 

            const prevY = fighter.y;

            fighter.vy -= fighter.gravity * delta;
            fighter.y += fighter.vy * delta;
            fighter.x += fighter.vx * delta;
            fighter.vx = THREE.MathUtils.lerp(fighter.vx, 0, delta * 5);

            fighter.isGrounded = false; 

            if (fighter.vy <= 0) {
                for (let plat of platforms) {
                    if (fighter.x > plat.x - plat.halfWidth && fighter.x < plat.x + plat.halfWidth) {
                        if (prevY >= plat.y && fighter.y <= plat.y) {
                            fighter.y = plat.y;
                            fighter.vy = 0;
                            fighter.isGrounded = true;
                            fighter.canDoubleJump = true; 
                            break; 
                        }
                    }
                }
            }

            if (fighter.y < -15 || Math.abs(fighter.x) > 20) {
                fighter.stocks -= 1;
                updateDamageUI();

                if (fighter.stocks <= 0) {
                    fighter.isDead = true;
                    if (fighter.model) fighter.model.visible = false;
                    fighter.punchEffect.visible = false;
                    
                    const isP1Win = fighter.isCPU; 
                    endGame(isP1Win ? "1P WINS!" : "CPU WINS!", isP1Win ? "#33aaff" : "#ff3333");
                } else {
                    fighter.x = 0; fighter.y = 12; fighter.vy = 0; fighter.vx = 0; 
                    fighter.damage = 0; 
                    fighter.isPunching = false; 
                    fighter.canDoubleJump = true; 
                }
            }

            if (fighter.isPunching) {
                fighter.punchTimer += delta;
                if (fighter.punchTimer >= fighter.punchDuration) fighter.isPunching = false;
            }
        });

        if (gameStarted && !isGameOver) {
            checkAttack(p1, cpu); 
            checkAttack(cpu, p1); 
        }

        [p1, cpu].forEach(fighter => {
            if (fighter.isDead) return; 

            const visualY = fighter.y + fighter.footOffset;

            if (fighter.isPunching) {
                const p = fighter.punchTimer / fighter.punchDuration;
                if (p < 0.2) {
                    fighter.model.position.x = fighter.x - (0.15 * fighter.facing) * (p/0.2);
                } else if (p < 0.6) {
                    const ease = (p - 0.2) / 0.4;
                    fighter.model.position.x = fighter.x - (0.15 * fighter.facing) + (0.8 * fighter.facing) * ease;
                } else {
                    const ease = (p - 0.6) / 0.4;
                    fighter.model.position.x = fighter.x + (0.65 * fighter.facing) * (1 - ease);
                }
                fighter.model.position.y = visualY;
                fighter.model.rotation.y = fighter.facing === 1 ? Math.PI / 2 : -Math.PI / 2;
                fighter.model.rotation.x = 0;

                fighter.punchEffect.visible = true;
                fighter.punchEffect.position.x = fighter.model.position.x + (1.2 * fighter.facing);
                fighter.punchEffect.position.y = visualY + 1.0; 
                
                if (p < 0.3) {
                    const ep = p / 0.3;
                    fighter.punchEffect.scale.set(ep, ep, ep);
                    fighter.punchEffect.material.opacity = 0.8;
                } else {
                    const ep = (p - 0.3) / 0.7;
                    fighter.punchEffect.scale.set(1 + ep*2, 1 - ep*0.5, 1 - ep*0.5); 
                    fighter.punchEffect.material.opacity = 0.8 * (1 - ep);
                }
            } else {
                fighter.punchEffect.visible = false;
                
                fighter.model.position.x = fighter.x;
                fighter.model.position.y = visualY;
                fighter.model.rotation.y = fighter.facing === 1 ? Math.PI / 2 : -Math.PI / 2;
                
                if (Math.abs(fighter.vx) > 5) fighter.model.rotation.x = -0.3; 
                else if (!fighter.isGrounded) fighter.model.rotation.x = 0.15; 
                else fighter.model.rotation.x = 0;
            }
        });

        const midX = (p1.x + cpu.x) / 2; 
        const midY = (p1.y + cpu.y) / 2;
        const distance = Math.abs(p1.x - cpu.x); 
        
        camera.position.x += (midX - camera.position.x) * 0.1;
        camera.position.y = 3 + (midY > 0 ? midY * 0.2 : 0);
        
        const targetCamZ = Math.max(9, Math.min(20, 6 + distance * 0.8));
        camera.position.z += (targetCamZ - camera.position.z) * 0.1;
        
        camera.lookAt(camera.position.x, (midY > 0 ? midY * 0.5 : 0) + p1.footOffset, 0);
    }
    renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', onWindowResize);
function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}
