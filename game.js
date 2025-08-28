const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

canvas.width = 1000;
canvas.height = 500;

// =====================
// Input
// =====================
let keys = {};
let mouse = { x: 0, y: 0, pressed: false };

window.addEventListener("keydown", e => keys[e.key.toLowerCase()] = true);
window.addEventListener("keyup", e => keys[e.key.toLowerCase()] = false);
canvas.addEventListener("mousemove", e => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = e.clientX - rect.left;
  mouse.y = e.clientY - rect.top;
});
canvas.addEventListener("mousedown", () => mouse.pressed = true);
canvas.addEventListener("mouseup", () => mouse.pressed = false);

// =====================
// Utilities
// =====================
function angleBetween(x1, y1, x2, y2) {
  return Math.atan2(y2 - y1, x2 - x1);
}

// =====================
// Classes
// =====================
class Bullet {
  constructor(x, y, angle, speed, owner) {
    this.x = x; this.y = y;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.owner = owner;
    this.radius = 5;
  }
  update() { this.x += this.vx; this.y += this.vy; }
  draw(cameraX) {
    ctx.fillStyle = this.owner === "player" ? "yellow" : "cyan";
    ctx.beginPath();
    ctx.arc(this.x - cameraX, this.y, this.radius, 0, Math.PI*2);
    ctx.fill();
  }
}

class Pickup {
  constructor(x, y, type) {
    this.x = x; this.y = y; this.type = type; 
    this.width = 16; this.height = 16;
  }
  draw(cameraX) {
    ctx.fillStyle = this.type === 'health' ? 'lime' : 'orange';
    ctx.fillRect(this.x - cameraX, this.y, this.width, this.height);
  }
  checkCollision(player) {
    if(player.x < this.x+this.width && player.x+player.width>this.x &&
       player.y < this.y+this.height && player.y+player.height>this.y) {
      if(this.type === 'health') player.health = Math.min(player.health+2,6);
      else player.weapon = this.type;
      return true;
    }
    return false;
  }
}

class Player {
  constructor(spawnX, spawnY) {
    this.x = spawnX; this.y = spawnY;
    this.width = 28; this.height = 44;
    this.vx = 0; this.vy = 0;
    this.speed = 4; this.gravity = 0.7; this.jumpPower = -13;
    this.onGround = false; this.health = 6; this.weapon = 'pistol';
    this.lastShot = 0; this.gunRecoil = 0;
  }
  update() {
    // Movement WASD
    this.vx = 0;
    if(keys['a']) this.vx = -this.speed;
    if(keys['d']) this.vx = this.speed;
    if(keys['w'] && this.onGround) { this.vy = this.jumpPower; this.onGround=false; }

    this.vy += this.gravity;
    this.x += this.vx; this.y += this.vy;

    // Platform collisions
    this.onGround = false;
    currentPlatforms.forEach(p => {
      if(this.x+this.width>p.x && this.x<p.x+p.width &&
         this.y+this.height>p.y && this.y+this.height< p.y+20 && this.vy>=0){
        this.y = p.y - this.height;
        this.vy = 0;
        this.onGround = true;
      }
    });

    // World bounds
    if(this.x<0) this.x=0;
    if(this.x+this.width>2200) this.x=2200-this.width;

    // Shooting
    if(mouse.pressed && Date.now()-this.lastShot>200){
      const angle = angleBetween(this.x+this.width/2,this.y+this.height/2,mouse.x+cameraX,mouse.y);
      bullets.push(new Bullet(this.x+this.width/2,this.y+this.height/2,angle,10,'player'));
      this.lastShot = Date.now();
      this.gunRecoil=5;
    }
    if(this.gunRecoil>0) this.gunRecoil--;
  }
  draw(cameraX) {
    const cx = this.x-cameraX+this.width/2;
    const cy = this.y+this.height/2;

    // Legs swing
    const legSwing = Math.sin(Date.now()/120)*6*(this.vx!==0?1:0);

    ctx.strokeStyle="#d0ffd0"; ctx.lineWidth=2;

    // Legs
    ctx.beginPath();
    ctx.moveTo(cx, cy+this.height/2);
    ctx.lineTo(cx-10, cy+this.height/2+20+legSwing);
    ctx.moveTo(cx, cy+this.height/2);
    ctx.lineTo(cx+10, cy+this.height/2+20-legSwing);
    ctx.stroke();

    // Body
    ctx.beginPath();
    ctx.moveTo(cx, cy+this.height/2);
    ctx.lineTo(cx, cy-this.height/2);
    ctx.stroke();

    // Arms
    ctx.beginPath();
    ctx.moveTo(cx, cy-this.height/2+10);
    ctx.lineTo(cx-12, cy-this.height/2+22);
    ctx.stroke();

    // Gun arm
    const angle = angleBetween(cx,cy-this.height/2+10,mouse.x,mouse.y);
    ctx.save();
    ctx.translate(cx, cy-this.height/2+10);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0,0);
    ctx.lineTo(20-this.gunRecoil,0);
    ctx.stroke();
    ctx.restore();

    // Head
    ctx.beginPath();
    ctx.arc(cx, cy-this.height/2-8,8,0,Math.PI*2);
    ctx.stroke();

    // Health bar
    ctx.fillStyle="red";
    ctx.fillRect(cx-this.width/2, this.y-12,this.width,5);
    ctx.fillStyle="lime";
    ctx.fillRect(cx-this.width/2, this.y-12,(this.health/6)*this.width,5);
  }
}

class Enemy {
  constructor(x,y,left,right){
    this.x=x; this.y=y; this.width=28; this.height=40;
    this.health=3; this.speed=1.5; this.dir=Math.random()<0.5?-1:1;
    this.leftBound=left; this.rightBound=right; this.shootCooldown=Math.floor(Math.random()*100);
  }
  update(){
    // patrol
    this.x += this.speed*this.dir;
    if(this.x<this.leftBound){this.x=this.leftBound;this.dir=1;}
    if(this.x>this.rightBound){this.x=this.rightBound;this.dir=-1;}

    currentPlatforms.forEach(p=>{
      const cx=this.x+this.width/2;
      if(cx>p.x && cx<p.x+p.width){this.y=p.y-this.height;}
    });

    // shooting
    this.shootCooldown--;
    const dx=Math.abs(player.x-this.x);
    const dy=Math.abs(player.y-this.y);
    if(dx<520 && dy<120 && this.shootCooldown<=0){
      const angle=angleBetween(this.x+this.width/2,this.y+this.height/2,player.x+player.width/2,player.y+player.height/2);
      bullets.push(new Bullet(this.x+this.width/2,this.y+this.height/2,angle,6,'enemy'));
      this.shootCooldown=90;
    }
  }
  draw(cameraX){
    const cx=this.x-cameraX+this.width/2;
    const cy=this.y+this.height/2;
    ctx.strokeStyle="#ff6b6b"; ctx.lineWidth=2;

    // Body
    ctx.beginPath();
    ctx.moveTo(cx, cy+this.height/2);
    ctx.lineTo(cx, cy-this.height/2);
    ctx.stroke();

    // Arms
    ctx.beginPath();
    ctx.moveTo(cx, cy-this.height/2+10);
    ctx.lineTo(cx-12, cy-this.height/2+22);
    ctx.stroke();

    // Gun arm
    ctx.beginPath();
    ctx.moveTo(cx, cy-this.height/2+10);
    ctx.lineTo(cx+18, cy-this.height/2+10);
    ctx.stroke();

    // Head
    ctx.beginPath();
    ctx.arc(cx, cy-this.height/2-8,7,0,Math.PI*2);
    ctx.stroke();

    // Health bar
    ctx.fillStyle="red";
    ctx.fillRect(cx-this.width/2, this.y-8,this.width,5);
    ctx.fillStyle="lime";
    ctx.fillRect(cx-this.width/2, this.y-8,(this.health/3)*this.width,5);
  }
}

// =====================
// Levels
// =====================
const levels = [
  {
    background:{from:'#6aa2ff',to:'#5b8be0'},
    platforms:[
      {x:0,y:420,width:2200,height:80},
      {x:300,y:320,width:180,height:16},
      {x:650,y:270,width:160,height:16}
    ],
    enemies:[
      new Enemy(520,360-40,460,650),
      new Enemy(900,220-40,920,1060)
    ],
    pickups:[
      new Pickup(340,300,'shotgun'),
      new Pickup(700,250,'health')
    ]
  },
  {
    background:{from:'#ffd57a',to:'#e08f5a'},
    platforms:[
      {x:0,y:420,width:2200,height:80},
      {x:400,y:330,width:160,height:16},
      {x:800,y:280,width:160,height:16}
    ],
    enemies:[
      new Enemy(450,360-40,400,600),
      new Enemy(950,230-40,900,1060),
      new Enemy(1300,300-40,1250,1400)
    ],
    pickups:[
      new Pickup(420,310,'machinegun'),
      new Pickup(900,250,'health')
    ]
  }
];
let currentLevel = 0;

// =====================
// Game State
// =====================
let currentPlatforms = [];
let currentEnemies = [];
let currentPickups = [];
let bullets = [];
let cameraX = 0;
let gameOver = false;
let levelComplete=false;
let player;

// =====================
// Load Level
// =====================
function loadLevel(levelIndex){
  if(levelIndex>=levels.length){
    alert("You beat all levels!"); 
    currentLevel=0;
  }
  const lvl=levels[currentLevel];
  currentPlatforms = lvl.platforms;
  currentEnemies = lvl.enemies;
  currentPickups = lvl.pickups;
  player = new Player(120,360);
  bullets = [];
  gameOver = false;
  levelComplete=false;
  removeRestartButton();
}

// =====================
// Restart / Next Level Button
// =====================
function createRestartButton(text, callback){
  const btn=document.createElement("button");
  btn.innerText=text;
  btn.style.position="absolute";
  btn.style.left="50%";
  btn.style.top="50%";
  btn.style.transform="translate(-50%,-50%)";
  btn.style.padding="12px 24px";
  btn.style.fontSize="20px";
  btn.style.cursor="pointer";
  btn.id="restartBtn";
  document.body.appendChild(btn);
  btn.onclick=callback;
}
function removeRestartButton(){
  const btn=document.getElementById("restartBtn");
  if(btn) document.body.removeChild(btn);
}

// =====================
// Update & Draw
// =====================
function update(){
  if(gameOver || levelComplete) return;

  player.update();
  currentEnemies.forEach(e=>e.update());
  bullets.forEach(b=>b.update());

  // bullets collision
  for(let i=bullets.length-1;i>=0;i--){
    const b=bullets[i];
    if(b.owner==='player'){
      currentEnemies.forEach(e=>{
        if(b.x>e.x && b.x<e.x+e.width && b.y>e.y && b.y<e.y+e.height){
          e.health-=1;
          bullets.splice(i,1);
        }
      });
    } else {
      if(b.x>player.x && b.x<player.x+player.width && b.y>player.y && b.y<player.y+player.height){
        player.health-=1;
        bullets.splice(i,1);
      }
    }
  }

  // remove dead enemies
  currentEnemies = currentEnemies.filter(e=>e.health>0);

  // pickups
  for(let i=currentPickups.length-1;i>=0;i--){
    if(currentPickups[i].checkCollision(player)) currentPickups.splice(i,1);
  }

  // player dead
  if(player.health<=0){
    gameOver=true;
    createRestartButton("Try Again", ()=>{ loadLevel(currentLevel); });
  }

  // level clear
  if(currentEnemies.length===0 && !gameOver){
    levelComplete=true;
    createRestartButton("Next Level", ()=>{
      currentLevel++;
      loadLevel(currentLevel);
    });
  }

  // camera follow
  cameraX = player.x - canvas.width/2 + player.width/2;
  if(cameraX<0) cameraX=0;
  if(cameraX>2200-canvas.width) cameraX=2200-canvas.width;
}

function draw(){
  ctx.clearRect(0,0,canvas.width,canvas.height);

  // background gradient
  const bg = levels[currentLevel].background;
  const gradient = ctx.createLinearGradient(0,0,0,canvas.height);
  gradient.addColorStop(0,bg.from);
  gradient.addColorStop(1,bg.to);
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,canvas.width,canvas.height);

  // platforms
  ctx.fillStyle="#654321";
  currentPlatforms.forEach(p=>ctx.fillRect(p.x-cameraX,p.y,p.width,p.height));

  // pickups
  currentPickups.forEach(p=>p.draw(cameraX));

  player.draw(cameraX);
  currentEnemies.forEach(e=>e.draw(cameraX));
  bullets.forEach(b=>b.draw(cameraX));

  // Level Complete overlay
  if(levelComplete){
    ctx.fillStyle="rgba(0,0,0,0.5)";
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle="white";
    ctx.font="36px Arial";
    ctx.textAlign="center";
    ctx.fillText("Level Complete!", canvas.width/2, canvas.height/2 - 40);
  }
}

function loop(){
  update();
  draw();
  requestAnimationFrame(loop);
}

loadLevel(currentLevel);
loop();
