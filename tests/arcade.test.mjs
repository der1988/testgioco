import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "vite";

const effects = { effect() {}, sound() {} };
const drawing = new Proxy(
  {},
  { get: (_, key) => (key === "c" ? drawing : () => {}) },
);
const precisionRuns = new Set(["KNIFE", "CHAIN", "YOYO", "PENDULUM", "ECHO"]);

function play(cart, attempt, neutral = false) {
  const random = Math.random;
  let seed = 342 + attempt;
  Math.random = () =>
    ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  try {
    const game = cart.create(effects);
    for (let frame = 0; frame < 14400 && !game.outcome(); frame++) {
      const time = frame / 120;
      const precision = precisionRuns.has(cart.name);
      let x = Math.sin(
        time * (precision ? 0.23 + attempt * 0.087 : 1.4 + attempt * 0.46) +
          (precision ? attempt : 0),
      );
      let y = precision
        ? Math.sin(time * (0.67 + attempt * 0.053) + attempt)
        : Math.cos(time * (1.1 + attempt * 0.29)) * 0.85;
      if (cart.name === "INFLATE") {
        x = 0;
        y = 0.64;
      }
      if (cart.name === "DRILL" && attempt < 2) x = 0;
      const held = (key) =>
        precision
          ? (key === "a" && frame % (130 + attempt * 7) < 30 + attempt * 4) ||
            (key === "down" && frame % (174 + attempt * 18) < 81 + attempt * 2)
          : (key === "a" &&
              (cart.name === "INFLATE" ||
                cart.name === "GRAVITY" ||
                frame % 224 < 174)) ||
            (key === "down" && frame % 420 > 260);
      const pressed = (key) =>
        precision
          ? (key === "a" &&
              (attempt === 0
                ? frame === 0
                : frame % (78 + attempt * 22) === 0)) ||
            (key === "s" && attempt > 0 && frame % (423 + attempt * 23) === 0)
          : (key === "a" && frame % (42 + attempt * 13) === 0) ||
            (key === "s" && frame % 631 === 130) ||
            (key === "up" && frame % 260 === 0) ||
            (key === "down" && frame % 320 === 15);
      if (precision && attempt === 0) x = y = 0;
      game.step(
        1 / 120,
        neutral
          ? { x: 0, y: 0, held: () => false, pressed: () => false }
          : { x, y, held, pressed },
      );
      if (frame % 480 === 0) {
        game.draw(drawing);
        assert(Number.isFinite(game.score()), cart.name);
        assert(game.hud().length > 0, cart.name);
        assert(
          (game.level?.() ?? 1) >= 1 && (game.level?.() ?? 1) <= 10,
          cart.name,
        );
      }
    }
    return { outcome: game.outcome(), level: game.level?.() };
  } finally {
    Math.random = random;
  }
}

test("the 20 original cartridges launch, can win and can reach their final stage", async (t) => {
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false },
  });
  try {
    const { carts } = await vite.ssrLoadModule("/src/games/index.ts");
    const { originalCatalog } = await vite.ssrLoadModule("/src/catalog.ts");
    const names = [
      "WRECKING BALL",
      "SAWFALL",
      "MULTIPLY",
      "MAGNET",
      "SPIN",
      "GRAVITY",
      "HAMMER",
      "VOLTAGE",
      "CHAIN",
      "AVALANCHE",
      "KNIFE",
      "DRILL",
      "DOMINO",
      "YOYO",
      "INFLATE",
      "SPRING",
      "PAINT",
      "FUSE",
      "PENDULUM",
      "ECHO",
    ];
    assert.deepEqual(
      originalCatalog.map((entry) => entry.name),
      names,
    );
    assert.deepEqual(
      originalCatalog.map((entry) => entry.cart),
      carts,
    );
    for (const cart of carts) {
      await t.test(cart.name, () => {
        cart.preview(drawing, 0.7);
        if (cart.create(effects).sandbox) {
          const game = cart.create(effects);
          for (let frame = 0; frame < 14400; frame++)
            game.step(1 / 120, {
              x: Math.sin(frame / 90),
              y: 0,
              rx: Math.sin(frame / 60),
              ry: Math.cos(frame / 80),
              held: () => false,
              pressed: (key) => key === "a" && frame % 400 === 0,
            });
          game.draw(drawing);
          assert.equal(game.outcome(), undefined);
          return;
        }
        const hasStages = Boolean(cart.create(effects).level);
        let won = false;
        let finalStage = false;
        for (let attempt = 0; attempt < 12; attempt++) {
          const result = play(cart, attempt);
          won ||= result.outcome === "win";
          finalStage ||= result.level === 10;
          if (won && (finalStage || !hasStages)) break;
        }
        assert(won, "Scripted inputs did not reach victory");
        if (hasStages)
          assert(finalStage, "Scripted runs never reached stage ten");
      });
    }
    await t.test("inactivity can cause a loss", () => {
      for (const title of ["WRECKING BALL", "MULTIPLY", "DRILL", "DOMINO"])
        assert.equal(
          play(
            carts.find((c) => c.name === title),
            0,
            true,
          ).outcome,
          "lose",
        );
    });
  } finally {
    await vite.close();
  }
});

test("the vertical dive holds its angle, spends power, resumes rotation and can rearm", async () => {
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false },
  });
  try {
    const { VerticalDive } = await vite.ssrLoadModule("/src/dive.ts");
    const dive = new VerticalDive(Math.PI / 2 - 0.03);
    assert.equal(dive.update(0.01, 5, true, 0.4), true);
    assert.equal(dive.angle, Math.PI / 2);
    dive.update(0.15, 5, true, 0.4);
    assert.equal(dive.angle, Math.PI / 2);
    assert(dive.fraction > 0.5 && dive.fraction < 1);
    dive.consume(0.3);
    assert(!dive.locked);
    const resumed = dive.angle;
    dive.update(0.01, 5, true, 0.4);
    assert(dive.angle > resumed);
    for (let i = 0; i < 160 && !dive.locked; i++)
      dive.update(0.01, 5, true, 0.4);
    assert(dive.locked);
    dive.update(0.01, 5, false, 0.4);
    assert(!dive.locked);
  } finally {
    await vite.close();
  }
});

test("52 flat entries cap each gameplay mechanic at two", async (t) => {
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false },
  });
  try {
    const { catalog, powerLabel } = await vite.ssrLoadModule("/src/catalog.ts");
    const { carts } = await vite.ssrLoadModule("/src/games/index.ts");
    const full = catalog
      .filter((entry) => entry.cart)
      .map((entry) => entry.cart);
    const additions = full.filter((cart) => !carts.includes(cart));
    assert.equal(catalog.length, 52);
    assert.equal(new Set(catalog.map((x) => x.name)).size, 52);
    assert.deepEqual(
      catalog.flatMap((x) => (x.classic ? [x.classic] : [])),
      ["shorebird", "crossline"],
    );
    assert.equal(additions.length, 30);
    const counts = new Map();
    for (const entry of catalog) {
      counts.set(entry.mechanic, (counts.get(entry.mechanic) ?? 0) + 1);
      if (entry.cart) assert(powerLabel[entry.name], entry.name);
    }
    assert([...counts.values()].every((n) => n <= 2));
    for (const cart of additions)
      await t.test(cart.name, () => {
        cart.preview(drawing, 0.7);
        const game = cart.create(effects);
        for (let tick = 0; tick < 14400 && !game.outcome(); tick++) {
          game.step(1 / 120, {
            x: Math.sin(tick / 142),
            y: Math.cos(tick / 103),
            power: 1.22,
            held: (key) => key === "a" && tick % 200 < 113,
            pressed: (key) =>
              (key === "a" && tick % 83 === 0) ||
              (key === "s" && tick % 317 === 0) ||
              (key === "left" && tick % 181 === 10) ||
              (key === "right" && tick % 117 === 0),
          });
          if (tick % 240 === 0) {
            game.draw(drawing);
            assert(Number.isFinite(game.score()));
            assert(game.hud().length > 0);
          }
        }
        // These are continuous games: a finished flock or orbit does not end play.
        if (!["ORBITA DI LUCE", "SHEEPDOG"].includes(cart.name))
          assert(["win", "lose"].includes(game.outcome()));
        assert.equal(cart.create(effects).outcome(), undefined);
      });
    await t.test("Sheepdog can herd a randomized flock and starts a fresh round without losing score", async () => {
      const { createSheepdogWorld, pasture, sheepPen } = await vite.ssrLoadModule("/src/oddities/sheepdog.ts");
      const calls = [];
      let seed = 3;
      const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
      const world = createSheepdogWorld({
        sound: (tone) => calls.push(tone),
        effect: (_x,_y,_color,tone) => calls.push(tone),
      }, random);
      const s = world.state;
      const layout = () => s.flock.map(q => [q.x,q.y]);
      const idle = {x: 0, y: 0, held: () => false, pressed: () => false};
      const valid = ({dog,flock}) => {
        assert.equal(flock.length, 9);
        for (const [j,q] of flock.entries()) {
          assert.equal(q.sheltered, false);
          assert(q.x > pasture.left + q.r && q.x < sheepPen.left - 30);
          assert(q.y > pasture.top + q.r && q.y < pasture.bottom - q.r);
          for (const v of [...flock.slice(j+1),dog])
            assert(Math.hypot(q.x-v.x,q.y-v.y) > q.r+v.r);
        }
      };
      for (let j = 0; j < 80; j++)
        valid(createSheepdogWorld(effects, random).state);
      seed = 3;
      valid(s);
      const before = layout(), firstDog = [s.dog.x,s.dog.y];
      let target, picked = 0, furthestCamera = 0;
      for (let j = 0; j < 24000 && !s.completed; j++) {
        if (!target || target.sheltered || target.x >= sheepPen.left-24 || j-picked>1800) {
          target = s.flock.filter(q=>!q.sheltered && q.x<sheepPen.left-24)
            .sort((a,b)=>a.x-b.x)[0] ?? s.flock.find(q=>!q.sheltered);
          picked=j;
        }
        const dx=sheepPen.left-target.x,dy=(sheepPen.gateTop+sheepPen.gateBottom)*.5-target.y;
        const l=Math.hypot(dx,dy)||1, cx=dx/l,cy=dy/l;
        const ddx=s.dog.x-target.x,ddy=s.dog.y-target.y;
        const gap=Math.hypot(ddx,ddy), cross=ddx*cx+ddy*cy;
        const offAxis=-ddx*cy+ddy*cx, dir=offAxis<0?-1:1;
        let x=-cx*35-ddx,y=-cy*35-ddy;
        // Approach from the far side instead of driving sheep away from the gate.
        if(cross>-15 && gap<72) {
          if(cross>-2 && Math.abs(offAxis)<63) [x,y]=[-cy*dir*73-ddx,cx*dir*73-ddy];
          else [x,y]=[-cx*43-cy*dir*26-ddx,-cy*43+cx*dir*26-ddy];
        }
        const normalizer=Math.max(11,Math.hypot(x,y));
        world.step(1/60,{...idle,x:x/normalizer,y:y/normalizer});
        furthestCamera=Math.max(furthestCamera,s.view.x);
      }
      assert.equal(s.completed, 1);
      assert.equal(s.home, 9);
      assert(furthestCamera>100);
      assert.equal(world.score(),1800);
      assert.match(world.hud(), /ROUND 1 COMPLETE/);
      assert(calls.includes("hoof") && calls.includes("bleat") && calls.includes("win"));
      for(let j=0;j<175;j++) world.step(1/60,idle);
      valid(s);
      assert.notDeepEqual(layout(),before);
      assert.notDeepEqual([s.dog.x,s.dog.y],firstDog);
      assert.match(world.hud(), /IN PEN 0\/9  ROUND 2/);
      assert.equal(world.score(),1800);
    });
    await t.test("Ink Debt can be solved using only valid pours", () => {
      const game = full
        .find((cart) => cart.name === "INK DEBT")
        .create(effects);
      let cursor = 0;
      const push = (key, steps = 1) => {
        for (let n = 0; n < steps; n++)
          game.step(1 / 120, {
            x: 0,
            y: 0,
            held: () => false,
            pressed: (k) => n === 0 && k === key,
          });
      };
      function select(target) {
        while (cursor !== target) {
          push("right");
          cursor = (cursor + 1) % 5;
        }
      }
      for (const [from, to, count] of [
        [1, 0, 3],
        [1, 2, 2],
        [3, 2, 3],
        [3, 4, 2],
      ])
        for (let n = 0; n < count; n++) {
          select(from);
          push("a", 18);
          select(to);
          push("a", 18);
        }
      assert.equal(game.outcome(), "win");
    });
    await t.test(
      "Still Room can be crossed by moving through its frozen gaps",
      () => {
        const game = full
          .find((cart) => cart.name === "STILL ROOM")
          .create(effects);
        let x = 22,
          y = 98;
        function travel(target, vertical) {
          const current = vertical ? y : x;
          const dir = Math.sign(target - current);
          for (
            let n = 0;
            n < Math.round((Math.abs(target - current) * 120) / 110);
            n++
          ) {
            game.step(1 / 120, {
              x: vertical ? 0 : dir,
              y: vertical ? dir : 0,
              held: () => false,
              pressed: () => false,
            });
            if (vertical) y += (dir * 110) / 120;
            else x += (dir * 110) / 120;
          }
        }
        for (const [index, wall] of [84, 142, 198, 253].entries()) {
          travel(96 + Math.sin(index) * 39, true);
          travel(wall + 18, false);
        }
        travel(300, false);
        assert.equal(game.outcome(), "win");
      },
    );
  } finally {
    await vite.close();
  }
});

test("Daily Lab unlocks distinct games at Rome midnight and keeps earlier releases", async () => {
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false },
  });
  try {
    const { dailyEdition, releasedGames, releases, romeDate } =
      await vite.ssrLoadModule("/src/daily.ts");
    const { catalog } = await vite.ssrLoadModule("/src/catalog.ts");
    const before = new Date("2026-11-30T22:59:59Z");
    const after = new Date("2026-11-30T23:00:00Z");
    assert.equal(dailyEdition(before), undefined);
    assert.equal(dailyEdition(after).cart.name, "AMBER PRESS");
    assert.equal(romeDate(new Date("2026-07-14T22:00:00Z")), "2026-07-15");
    assert.deepEqual(
      releasedGames(new Date("2026-12-03T08:00:00Z")).map((x) => x.name),
      [
        "AMBER PRESS",
        "MOTH POST",
        "ANT TRAIL",
        "DRAGONFLY",
        "DUNG ROLL",
        "SEAM RIDER",
      ],
    );
    for (const { cart } of releases) {
      assert(!catalog.some((entry) => entry.name === cart.name));
      const game = cart.create(effects);
      cart.preview(drawing, 1);
      game.draw(drawing);
      for (let frame = 0; frame < 10800 && !game.outcome(); frame++) {
        game.step(1 / 120, {
          x: 0,
          y: 0,
          pressed: () => false,
          held: () => false,
        });
      }
      assert.equal(game.outcome(), "lose");
    }
  } finally {
    await vite.close();
  }
});

test("the catalog moves once per tap, accelerates when held, and reaches the last card", async () => {
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false },
  });
  try {
    const { catalogDirection, catalogRepeat, moveSelection } =
      await vite.ssrLoadModule("/src/catalog-navigation.ts");
    const pad = {
      axes: [0.6, 0.6],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    };
    assert.equal(catalogDirection(pad), "right");
    pad.buttons[14].pressed = true;
    assert.equal(catalogDirection(pad), "left");
    const repeat = catalogRepeat();
    assert.equal(repeat("right", 0), "right");
    assert.equal(repeat("right", 110), undefined);
    assert.equal(repeat(undefined, 115), undefined);
    assert.equal(repeat("right", 145), "right");
    assert.equal(repeat("right", 474), undefined);
    assert.equal(repeat("right", 475), "right");
    assert.equal(repeat("right", 1197), "right");
    assert.equal(repeat("right", 1267), "right");
    let index = 0;
    for (let step = 0; step < 65; step++)
      index = moveSelection(index, "right", 66, 4);
    assert.equal(index, 65);
    assert.equal(moveSelection(index, "right", 66, 4), 65);
    assert.equal(moveSelection(63, "down", 66, 4), 65);
    assert.equal(moveSelection(65, "up", 66, 4), 61);
    assert.equal(moveSelection(0, "left", 66, 4), 0);
  } finally {
    await vite.close();
  }
});

test("Hammer ignores further presses after its one drop gesture", async () => {
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false },
  });
  try {
    const { hammer } = await vite.ssrLoadModule("/src/games/hammer.ts");
    const a = hammer.create(effects),
      b = hammer.create(effects);
    for (let frame = 0; frame < 10000 && !a.outcome(); frame++) {
      const input = (press) => ({
        x: 0,
        y: 0,
        held: () => false,
        pressed: (key) => key === "a" && press,
      });
      a.step(1 / 120, input(frame === 0));
      b.step(1 / 120, input(frame % 60 === 0));
      assert.equal(a.hud(), b.hud());
      assert.equal(a.score(), b.score());
    }
  } finally {
    await vite.close();
  }
});

test("Chain grows only while its free end is actively steered",async()=>{
 const vite=await createServer({server:{middlewareMode:true,hmr:false}});
 try{
 const {chain}=await vite.ssrLoadModule("/src/games/chain.ts");
 const game=chain.create(effects);
 const input=(pressed=false,rx=0)=>({x:0,y:0,rx,ry:0,held:()=>false,pressed:key=>pressed&&key==="a"});
 game.step(1/120,input(true));
 for(let j=0;j<240;j++)game.step(1/120,input());
 assert.match(game.hud(),/SEGMENTS 5 /);
 for(let j=0;j<240;j++)game.step(1/120,input(false,.8));
 assert(!game.hud().includes("SEGMENTS 5 "));
 }finally{await vite.close();}
});
