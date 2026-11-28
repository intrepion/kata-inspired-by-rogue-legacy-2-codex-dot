import { CLASSES, TRAITS, RELICS, blankSave, normalizeSave, heirs, makeWorld, cost, upgrade, hit, acquireRelic, rewardGold, rng, bossLocked, trialReady } from './core.js';
const canvas = document.querySelector('#game'), ctx = canvas.getContext('2d'), overlay = document.querySelector('#overlay'), status = document.querySelector('#status');
let save;
try {
    save = normalizeSave(JSON.parse(localStorage.hollow || '{}'));
}
catch {
    save = blankSave();
}
const persist = () => localStorage.hollow = JSON.stringify(save);
let state = 'menu', player, world, current = 0, keys = {}, last = 0, notice = '', noticeTime = 0, projectiles = [], enemyShots = [], particles = [], heirChoices = [];
const say = (s, t = 2.5) => { notice = s; noticeTime = t; };
function hud() { status.textContent = `GENERATION ${save.generation} · ${save.gold} GOLD · ${save.bossDefeated ? 'WARDEN SLAIN' : 'WARDEN AWAITS'}`; }
function menu(message = 'Choose an heir. Each life leaves its mark on the manor.', reroll = true) {
    state = 'menu';
    hud();
    overlay.hidden = false;
    if (reroll)
        heirChoices = heirs();
    overlay.innerHTML = `<div class="panel"><p class="eyebrow">THE FAMILY MANOR · GENERATION ${save.generation}</p><h2>The legacy continues</h2><p>${message}</p><div class="gold">${save.gold} gold · ${save.heirlooms.includes('wings') ? 'Wings inherited' : 'No heirlooms yet'} · ${save.bossDefeated ? 'Warden defeated' : 'Warden undefeated'}</div><div class="choices" id="upgrades"></div><p>Choose your next heir</p><div class="choices" id="heirs"></div></div>`;
    const ups = [['vigor', 'Vigor', '+15 health'], ['might', 'Might', '+4 weapon damage'], ['armor', 'Armor', '−1 damage taken'], ['mana', 'Focus', '+15 max mana']];
    for (const [id, name, desc] of ups) {
        let b = document.createElement('button');
        b.innerHTML = `${name} ${save[id]}<small>${desc} · ${cost(save[id])} gold</small>`;
        b.onclick = () => { if (upgrade(save, id)) {
            persist();
            menu('The manor grows. Your heirs are waiting.', false);
        } };
        overlay.querySelector('#upgrades').append(b);
    }
    for (const c of heirChoices) {
        let cl = CLASSES[c.classIndex], tr = TRAITS[c.traitIndex], b = document.createElement('button');
        b.innerHTML = `${c.name}<small>${cl.name} · ${tr.name}<br>${cl.desc}<br>${tr.desc}</small>`;
        b.onclick = () => start(c);
        overlay.querySelector('#heirs').append(b);
    }
}
function start(c) { let cl = CLASSES[c.classIndex], tr = TRAITS[c.traitIndex], base = Math.round((cl.hp + save.vigor * 15) * tr.hp); player = { ...c, x: 50, y: 390, w: 30, h: 48, vx: 0, vy: 0, face: 1, ground: false, jumps: 0, baseMaxHp: base, maxHp: base, hp: base, mana: 60 + save.mana * 15, maxMana: 60 + save.mana * 15, gold: 0, resolve: 100, relics: [], inv: 0, attack: 0, dash: 0, dashCooldown: 0, talent: 0, shield: 0, canopy: 0, spell: 0 }; world = makeWorld(Math.floor(Math.random() * 4294967296), save.bossDefeated); current = 0; projectiles = []; enemyShots = []; particles = []; enter(0); overlay.hidden = true; state = 'play'; last = 0; }
function makeEnemies(room) { if (room.type === 'entrance' || room.type === 'relic' || room.type === 'treasure')
    return []; let random = rng(room.seed), count = room.type === 'boss' ? 1 : room.type === 'heirloom' ? 3 : 2 + Math.floor(random() * 2); return Array.from({ length: count }, (_, i) => { let boss = room.type === 'boss', kind = boss ? 'warden' : i % 2 ? 'orb' : 'guard', hp = boss ? 280 : kind === 'orb' ? 36 : 52; return { x: boss ? 720 : 330 + i * 170, y: boss ? 340 : kind === 'orb' ? 290 : 410, w: boss ? 76 : 36, h: boss ? 110 : 40, hp, max: hp, kind, dir: -1, inv: 0, fire: 1 + random() * 2, phase: random() * 6 }; }); }
function enter(id, from = null) { current = id; let room = world[id]; room.visited = true; if (!room.enemies)
    room.enemies = makeEnemies(room); projectiles = []; enemyShots = []; if (from !== null) {
    let delta = id - from;
    if (delta === 1) {
        player.x = 30;
        player.y = 390;
    }
    else if (delta === -1) {
        player.x = 895;
        player.y = 390;
    }
    else if (delta === 3) {
        player.x = 465;
        player.y = 40;
        player.vy = 0;
    }
    else {
        player.x = 465;
        player.y = 385;
        player.vy = 0;
    }
} say(room.type === 'boss' ? 'THE HOLLOW WARDEN' : room.type === 'heirloom' ? 'TRIAL OF THE WINGS' : room.type === 'relic' ? 'RELIC SANCTUARY' : room.type === 'treasure' ? 'TREASURE CHAMBER' : room.type === 'entrance' ? 'THE THRESHOLD' : 'CASTLE CHAMBER'); }
function finish(dead = true) { save.gold += player.gold; save.generation++; persist(); menu(dead ? `${player.name} fell, leaving ${player.gold} gold. Relics vanish, but heirlooms and manor upgrades endure.` : `${player.name} returned with ${player.gold} gold. Their heir takes up the quest.`); }
function enemies() { return world[current].enemies.filter(e => e.hp > 0); }
function hurtEnemy(e, n) { if (e.hp <= 0 || e.inv > 0)
    return; e.hp -= n; e.inv = .16; particles.push({ x: e.x + e.w / 2, y: e.y, text: String(Math.round(n)), time: .6 }); if (e.hp <= 0) {
    player.gold += rewardGold(e.kind === 'warden' ? 180 : 24, player.traitIndex);
    player.mana = Math.min(player.maxMana, player.mana + 12);
    if (player.relics.includes('leech'))
        player.hp = Math.min(player.maxHp, player.hp + 5);
    if (e.kind === 'warden') {
        save.bossDefeated = true;
        save.bosses++;
        persist();
        say('WARDEN FALLEN · THE VICTORY IS INHERITED', 5);
    }
} }
function weapon() { if (player.attack > 0)
    return; const cl = CLASSES[player.classIndex]; player.attack = cl.name === 'Barbarian' ? .55 : .3; let damage = (cl.damage + save.might * 4) * (player.relics.includes('edge') ? 1.35 : 1); if (cl.name === 'Ranger')
    projectiles.push({ x: player.x + 15, y: player.y + 19, w: 20, h: 5, vx: player.face * 650, vy: 0, damage, life: 1.2 });
else {
    let range = cl.name === 'Knight' ? 78 : 95, area = { x: player.face > 0 ? player.x + player.w : player.x - range, y: player.y - 18, w: range, h: player.h + 36 };
    for (const e of enemies())
        if (hit(area, e))
            hurtEnemy(e, damage);
} }
function talent() { if (player.talent > 0)
    return; let name = CLASSES[player.classIndex].name; player.talent = name === 'Ranger' ? 9 : 6; if (name === 'Knight') {
    player.shield = 1.2;
    say('SHIELD RAISED', 1);
}
else if (name === 'Ranger') {
    player.canopy = 4;
    say('CANOPY · STAND STILL TO HEAL', 2);
}
else {
    for (const e of enemies())
        if (Math.abs(e.x - player.x) < 180)
            hurtEnemy(e, 38 + save.might * 2);
    say('WAR CRY', 1);
} }
function spell() { if (player.mana < 25 || player.spell > 0)
    return; player.mana -= 25; player.spell = .55; projectiles.push({ x: player.x + 15, y: player.y + 15, w: 22, h: 22, vx: player.face * 400, vy: 0, damage: 35 * (player.relics.includes('lens') ? 2 : 1), life: 1.6, spell: true }); }
function damagePlayer(amount, source) { if (player.inv > 0 || player.dash > .12)
    return; if (player.shield > 0) {
    player.mana = Math.min(player.maxMana, player.mana + 15);
    if (source && source.hp !== undefined)
        hurtEnemy(source, 28);
    say('BLOCKED', .8);
    return;
} player.hp -= Math.max(3, amount - save.armor); player.inv = .85; player.vy = -240; if (player.hp <= 0)
    finish(true); }
function interact() {
    let room = world[current], alive = enemies().length, nearShrine = Math.abs(player.x - 700) < 80 && player.y > 330;
    if (nearShrine && trialReady(room, alive)) {
        room.claimed = true;
        if (!save.heirlooms.includes('wings')) {
            save.heirlooms.push('wings');
            persist();
            say('WINGS INHERITED · DOUBLE JUMP UNLOCKED', 5);
        }
        else {
            player.hp = Math.min(player.maxHp, player.hp + 30);
            say('THE SHRINE RESTORES 30 HEALTH', 3);
        }
        return;
    }
    if (nearShrine && room.type === 'heirloom' && !room.claimed && alive) {
        say('DEFEAT THE TRIAL ENEMIES FIRST', 2);
        return;
    }
    if (nearShrine && room.type === 'treasure' && !room.claimed) {
        room.claimed = true;
        player.gold += rewardGold(90, player.traitIndex);
        player.hp = Math.min(player.maxHp, player.hp + 20);
        say('CHEST · GOLD AND 20 HEALTH', 3);
        return;
    }
    if (nearShrine && room.type === 'relic' && !room.claimed) {
        chooseRelic();
        return;
    }
    if (room.type === 'entrance' && player.x < 125 && player.gold > 0) {
        finish(false);
        return;
    }
    let target = null;
    for (const n of room.doors) {
        let d = n - current;
        if (d === -1 && player.x < 90 || d === 1 && player.x > 840 || d === -3 && player.y < 100 && player.x > 400 && player.x < 560 || d === 3 && player.y > 350 && player.x > 400 && player.x < 560)
            target = n;
    }
    if (target !== null) {
        if (bossLocked(world[target], save)) {
            say('THE WARDEN’S SEAL REQUIRES THE WINGS', 3);
            return;
        }
        enter(target, current);
    }
    else
        say('APPROACH A DOOR OR SHRINE AND PRESS E', 1.5);
}
function chooseRelic() { state = 'choice'; overlay.hidden = false; let available = RELICS.filter(r => !player.relics.includes(r.id)); let shift = world[current].seed % available.length; available = [...available.slice(shift), ...available.slice(0, shift)]; overlay.innerHTML = `<div class="panel"><p class="eyebrow">RELIC SANCTUARY</p><h2>Power has a price</h2><p>Resolve below 100% reduces maximum health by the same proportion. Relics last only this life.</p><div class="choices" id="relics"></div><button id="leave">Leave without a relic</button></div>`; let wrap = overlay.querySelector('#relics'); available.slice(0, 3).forEach(r => { let b = document.createElement('button'); b.innerHTML = `${r.name}<small>${r.desc}<br>−${r.cost} resolve</small>`; b.onclick = () => { acquireRelic(player, r.id); world[current].claimed = true; overlay.hidden = true; state = 'play'; say(`${r.name.toUpperCase()} ACQUIRED`, 3); }; wrap.append(b); }); overlay.querySelector('#leave').onclick = () => { overlay.hidden = true; state = 'play'; }; }
function update(dt) {
    let room = world[current], cl = CLASSES[player.classIndex], tr = TRAITS[player.traitIndex];
    for (const k of ['inv', 'attack', 'dash', 'dashCooldown', 'talent', 'shield', 'canopy', 'spell'])
        player[k] = Math.max(0, player[k] - dt);
    let dir = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
    if (dir)
        player.face = dir;
    player.vx = dir * cl.speed * (tr.speed || 1) * (player.relics.includes('boots') ? 1.2 : 1) * (player.dash > .12 ? 2.8 : 1);
    player.vy = Math.min(750, player.vy + 1150 * dt);
    let old = player.y + player.h;
    player.x = Math.max(0, Math.min(930, player.x + player.vx * dt));
    player.y += player.vy * dt;
    player.ground = false;
    let platforms = [{ x: 0, y: 450, w: 960 }, { x: 180, y: 350, w: 150 }, { x: 420, y: 270, w: 140 }, { x: 450, y: 170, w: 90 }, { x: 690, y: 350, w: 150 }];
    for (const p of platforms)
        if (player.vy >= 0 && old <= p.y && player.y + player.h >= p.y && player.x + player.w > p.x && player.x < p.x + p.w) {
            player.y = p.y - player.h;
            player.vy = 0;
            player.ground = true;
            player.jumps = 0;
        }
    if (player.y < 0) {
        player.y = 0;
        player.vy = 0;
    }
    if (player.canopy > 0 && !dir && player.ground)
        player.hp = Math.min(player.maxHp, player.hp + 4 * dt);
    if (keys.KeyJ)
        weapon();
    for (const e of enemies()) {
        e.inv = Math.max(0, e.inv - dt);
        e.phase += dt;
        e.fire -= dt;
        if (e.kind === 'orb') {
            e.y = 290 + Math.sin(e.phase * 2) * 45;
        }
        else {
            e.x += e.dir * (e.kind === 'warden' ? 100 : 65) * dt;
            if (e.x < 250 || e.x > 850)
                e.dir *= -1;
        }
        if (e.fire <= 0 && (e.kind === 'orb' || e.kind === 'warden')) {
            let dx = player.x - e.x, dy = player.y - e.y, mag = Math.hypot(dx, dy) || 1;
            enemyShots.push({ x: e.x, y: e.y + 10, w: 14, h: 14, vx: dx / mag * (e.kind === 'warden' ? 235 : 170), vy: dy / mag * (e.kind === 'warden' ? 235 : 170), life: 4 });
            e.fire = e.kind === 'warden' ? 1.1 : 2.5;
        }
        if (hit(player, e))
            damagePlayer(e.kind === 'warden' ? 24 : 15, e);
        if (state !== 'play')
            return;
    }
    for (const p of projectiles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        for (const e of enemies())
            if (hit(p, e)) {
                hurtEnemy(e, p.damage);
                p.life = 0;
                break;
            }
    }
    projectiles = projectiles.filter(p => p.life > 0 && p.x > -40 && p.x < 1000);
    for (const p of enemyShots) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (hit(p, player)) {
            damagePlayer(12);
            p.life = 0;
            if (state !== 'play')
                return;
        }
    }
    enemyShots = enemyShots.filter(p => p.life > 0);
    particles.forEach(p => { p.y -= 30 * dt; p.time -= dt; });
    particles = particles.filter(p => p.time > 0);
    noticeTime -= dt;
}
function draw() {
    let room = world[current];
    ctx.clearRect(0, 0, 960, 540);
    let g = ctx.createLinearGradient(0, 0, 0, 540);
    g.addColorStop(0, room.type === 'boss' ? '#472d3c' : '#28394a');
    g.addColorStop(1, '#111727');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 960, 540);
    ctx.fillStyle = '#344052';
    for (let x = 0; x < 960; x += 160) {
        ctx.fillRect(x + 35, 95, 80, 355);
        ctx.beginPath();
        ctx.arc(x + 75, 95, 40, Math.PI, 0);
        ctx.fill();
    }
    ctx.fillStyle = '#1b2533';
    for (let x = 55; x < 960; x += 160)
        ctx.fillRect(x, 130, 40, 150);
    for (const p of [{ x: 0, y: 450, w: 960 }, { x: 180, y: 350, w: 150 }, { x: 420, y: 270, w: 140 }, { x: 450, y: 170, w: 90 }, { x: 690, y: 350, w: 150 }]) {
        ctx.fillStyle = '#ad8a5e';
        ctx.fillRect(p.x, p.y, p.w, 12);
        ctx.fillStyle = '#5e5350';
        ctx.fillRect(p.x, p.y + 12, p.w, 10);
    }
    for (const n of room.doors) {
        let d = n - current, x = d === -1 ? 0 : d === 1 ? 920 : 450, y = d === -3 ? 20 : d === 3 ? 415 : 365;
        ctx.fillStyle = '#bc9e6d';
        ctx.fillRect(x, y, 40, 60);
        ctx.fillStyle = '#1a2431';
        ctx.fillRect(x + 6, y + 7, 28, 53);
        ctx.fillStyle = '#f5d391';
        ctx.font = '12px system-ui';
        ctx.fillText(d === -3 ? 'E ↑' : d === 3 ? 'E ↓' : d === -1 ? '← E' : 'E →', x, y - 5);
    }
    if (['relic', 'heirloom', 'treasure'].includes(room.type) && !room.claimed) {
        ctx.fillStyle = room.type === 'relic' ? '#b288d2' : room.type === 'heirloom' ? '#8ad3df' : '#e1b75f';
        ctx.fillRect(700, 405, 36, 40);
        ctx.fillStyle = '#fff3cc';
        ctx.font = '13px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(room.type === 'heirloom' && enemies().length ? 'CLEAR TRIAL' : 'E · ' + room.type.toUpperCase(), 718, 395);
        ctx.textAlign = 'left';
    }
    if (room.type === 'entrance') {
        ctx.fillStyle = '#dec38c';
        ctx.font = '12px system-ui';
        ctx.fillText('E: RETURN TO MANOR', 15, 490);
    }
    for (const e of enemies()) {
        ctx.fillStyle = e.inv ? '#fff' : e.kind === 'warden' ? '#b76170' : e.kind === 'orb' ? '#ab83c6' : '#cb8d69';
        ctx.fillRect(e.x, e.y, e.w, e.h);
        ctx.fillStyle = '#252536';
        ctx.fillRect(e.x + 5, e.y + 9, e.w - 10, 6);
        ctx.fillStyle = '#d67575';
        ctx.fillRect(e.x, e.y - 10, e.w * Math.max(0, e.hp) / e.max, 4);
    }
    ctx.fillStyle = player.inv && Math.floor(player.inv * 12) % 2 ? '#fff' : '#e3c68c';
    ctx.fillRect(player.x, player.y, player.w, player.h);
    ctx.fillStyle = '#567491';
    ctx.fillRect(player.x - 4, player.y + 17, 38, 25);
    ctx.fillStyle = '#222a37';
    ctx.fillRect(player.x + (player.face > 0 ? 17 : 4), player.y + 8, 9, 4);
    if (player.shield > 0) {
        ctx.strokeStyle = '#a9e9ec';
        ctx.lineWidth = 4;
        ctx.strokeRect(player.x - 8, player.y - 8, 46, 60);
    }
    if (player.canopy > 0) {
        ctx.fillStyle = '#82bf9c';
        ctx.fillRect(player.x - 25, player.y - 18, 80, 8);
    }
    if (player.attack > .12 && clName() !== 'Ranger') {
        ctx.fillStyle = '#f3e1a3';
        ctx.fillRect(player.face > 0 ? player.x + 30 : player.x - 60, player.y + 14, 60, 8);
    }
    for (const p of projectiles) {
        ctx.fillStyle = p.spell ? '#8bdbef' : '#f5e4b3';
        ctx.fillRect(p.x, p.y, p.w, p.h);
    }
    for (const p of enemyShots) {
        ctx.fillStyle = '#e78b9a';
        ctx.fillRect(p.x, p.y, p.w, p.h);
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui';
    particles.forEach(p => ctx.fillText(p.text, p.x, p.y));
    ctx.fillStyle = '#e8dcc3';
    ctx.font = 'bold 15px system-ui';
    ctx.fillText(`${player.name} · ${clName()} / ${TRAITS[player.traitIndex].name}`, 20, 28);
    ctx.fillStyle = '#3b3035';
    ctx.fillRect(20, 38, 190, 10);
    ctx.fillStyle = '#c86a69';
    ctx.fillRect(20, 38, 190 * Math.max(0, player.hp) / player.maxHp, 10);
    ctx.fillStyle = '#467b9f';
    ctx.fillRect(20, 53, 190 * player.mana / player.maxMana, 7);
    ctx.fillStyle = '#e9c577';
    ctx.font = '12px system-ui';
    ctx.fillText(`HP ${Math.ceil(player.hp)}/${player.maxHp} · ◈ ${player.gold} · RESOLVE ${player.resolve}%`, 20, 78);
    ctx.fillText(`F ${player.talent > 0 ? Math.ceil(player.talent) + 's' : 'READY'} · L SPELL 25 MANA · ${player.relics.length} RELICS`, 20, 96);
    ctx.textAlign = 'right';
    ctx.fillText('MAP · E AT DOORS', 930, 22);
    for (const r of world) {
        let x = 845 + r.x * 27, y = 30 + r.y * 22;
        ctx.fillStyle = r.id === current ? '#e7c578' : r.visited ? '#8193a4' : '#384453';
        ctx.fillRect(x, y, 19, 14);
        if (r.visited) {
            ctx.fillStyle = '#17202a';
            ctx.font = '10px system-ui';
            ctx.textAlign = 'center';
            ctx.fillText(({ entrance: 'S', relic: 'R', heirloom: 'H', treasure: '$', boss: 'B', combat: '' })[r.type] || '·', x + 9, y + 11);
        }
    }
    ctx.textAlign = 'center';
    if (noticeTime > 0) {
        ctx.fillStyle = '#f1dba7';
        ctx.font = 'bold 20px Georgia';
        ctx.fillText(notice, 480, 115);
    }
    ctx.textAlign = 'left';
}
function clName() { return CLASSES[player.classIndex].name; }
function loop(t) { if (!last)
    last = t; let dt = Math.min((t - last) / 1000, .033); last = t; if (state === 'play') {
    update(dt);
    if (state === 'play')
        draw();
} requestAnimationFrame(loop); }
addEventListener('keydown', e => { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
    e.preventDefault(); if (!keys[e.code] && state === 'play') {
    if (['Space', 'KeyW', 'ArrowUp'].includes(e.code) && player.jumps < (save.heirlooms.includes('wings') ? 2 : 1)) {
        player.vy = -540;
        player.jumps++;
        player.ground = false;
    }
    if (e.code === 'KeyK' && player.dashCooldown <= 0) {
        player.dash = .32;
        player.dashCooldown = 1;
        player.vy = 0;
    }
    if (e.code === 'KeyF')
        talent();
    if (e.code === 'KeyL')
        spell();
    if (e.code === 'KeyE')
        interact();
} keys[e.code] = true; });
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', () => keys = {});
document.querySelector('#reset').onclick = () => { if (confirm('Erase your saved legacy?')) {
    save = blankSave();
    persist();
    menu();
} };
menu();
requestAnimationFrame(loop);
