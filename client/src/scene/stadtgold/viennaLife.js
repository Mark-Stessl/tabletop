import * as T from 'three';

// Miniatures face local +Z. Their rigs stay off the scene graph; only three
// instanced meshes are rendered, regardless of the number of characters.
export function cityLife(core) {
    const rigs = new T.Group(), motion = [], batches = [[], [], []];
    const navy = 0x233145, milk = 0xfff3d9, ochre = 0xf6ad30, black = 0x231e27;
    const coats = [0xe53939, 0x0e9588, 0xffb923, 0x386adb, 0xcf487c, 0x743c9b];
    const tau = Math.PI * 2;
    function node(parent, x = 0, y = 0, z = 0) {
        const part = new T.Object3D();
        part.position.set(x, y, z);
        parent.add(part);
        return part;
    }
    function shape(type, parent, color, x, y, z, w, h, d) {
        const part = node(parent, x, y, z);
        part.scale.set(w, h, d);
        batches[type].push({ part, color });
        return part;
    }
    const oval = shape.bind(null, 0), block = shape.bind(null, 1), cone = shape.bind(null, 2);
    function actor(name, x, y, z, yaw, size) {
        const root = node(rigs, x, y, z);
        root.name = name;
        root.rotation.y = yaw;
        root.scale.setScalar(size);
        return root;
    }
    let count = 0;
    function person(x, y, z, yaw, walking = false, size = 1) {
        const id = count++, coat = coats[id % coats.length];
        const skin = [0xffc28a, 0xad6441, 0xe59a60, 0x794635, 0xf3b480][id % 5];
        const hair = [0x56352c, 0xc46b31, black, 0xf1ba50][id % 4];
        const p = actor('Passant', x, y, z, yaw, size);
        const upper = node(p, 0, .224);
        oval(upper, coat, 0, .113, 0, .252, .318, .196);
        oval(upper, skin, 0, .343, .008, .228, .24, .216);
        oval(upper, hair, 0, .402, -.02, .247, .171, .229);
        for (const s of [-1, 1]) {
            oval(upper, black, s * .044, .344, .108, .023, .028, .016);
            const leg = node(p, s * .062, .23);
            block(leg, navy, 0, -.096, 0, .082, .19, .092);
            block(leg, black, 0, -.2, .019, .089, .059, .137);
            const arm = node(upper, s * .128, .184);
            oval(arm, coat, 0, -.076, 0, .09, .203, .105);
            oval(arm, skin, 0, -.177, 0, .073, .082, .081);
            if (walking) motion.push(t => {
                const swing = s * .45 * Math.sin(t * 7.3 + id);
                arm.rotation.x = swing;
                leg.rotation.x = -swing;
            });
        }
        if (id % 3 === 0) {
            oval(upper, milk, 0, .467, 0, .26, .121, .253);
            block(upper, coat, 0, .451, .129, .205, .026, .116);
        } else if (id % 3 === 1) {
            oval(upper, hair, 0, .46, -.09, .133, .143, .136);
            block(upper, ochre, 0, .21, 0, .222, .056, .196);
        } else block(upper, 0x924427, 0, .12, -.106, .19, .216, .092);
        motion.push(t => {
            upper.position.y = .224 + (walking ? .027 * Math.abs(Math.sin(t * 7.3 + id)) : .006 * Math.sin(t * 2 + id));
            if (!walking) upper.rotation.y = .27 * Math.sin(t * .93 + id);
        });
        return p;
    }
    function pet(x, y, z, yaw, fur, cat = false, walking = false) {
        const p = actor(cat ? 'Katze' : 'Hund', x, y, z, yaw, cat ? .85 : 1);
        const phase = x + z;
        oval(p, fur, 0, .201, 0, .216, .219, .397);
        oval(p, cat ? 0x20b2b1 : 0xe42f30, 0, .263, .141, .208, .082, .182);
        const head = node(p, 0, .338, .18);
        oval(head, fur, 0, 0, 0, .24, .236, .222);
        oval(head, milk, 0, -.037, .103, .134, .096, cat ? .064 : .144);
        if (cat) oval(head, 0xed8773, 0, -.012, .135, .039, .029, .024);
        else oval(head, black, 0, -.017, .173, .061, .044, .042);
        for (const s of [-1, 1]) {
            oval(head, black, s * .059, .014, .094, .029, .036, .029);
            if (cat) {
                cone(head, fur, s * .076, .122, 0, .127, .17, .093);
                cone(head, 0xee9986, s * .076, .122, .023, .074, .109, .067);
                for (const tilt of [-1, 1])
                    block(head, milk, s * .097, -.038, .121, .128, .008, .008).rotation.z = tilt * .19;
            } else oval(head, 0x623825, s * .113, .004, -.028, .084, .197, .138);
            for (const end of [-1, 1]) {
                const leg = node(p, s * .066, .163, end * .113);
                block(leg, fur, 0, -.068, 0, .066, .139, .069);
                oval(leg, milk, 0, -.139, .013, .081, .058, .097);
                if (walking) motion.push(t => leg.rotation.x = end * s * .49 * Math.sin(10 * t + phase));
            }
        }
        const tail = node(p, 0, .219, -.149);
        if (cat) tail.scale.y = 1.52;
        oval(tail, fur, 0, .085, -.076, .071, .247, .067).rotation.x = -.72;
        oval(tail, milk, 0, .184, -.143, .067, .108, .064);
        motion.push(t => {
            tail.rotation.z = .68 * Math.sin(t * (cat ? 1.65 : 7) + phase);
            head.rotation.y = .41 * Math.sin(t * 1.6 + phase);
        });
        return p;
    }
    // Walk the stone ring in groups. Dogs keep pace on the inside.
    function orbit(p, angle, radius) {
        motion.push(t => {
            const a = angle + t * .178;
            p.position.x = radius * Math.sin(a);
            p.position.z = radius * Math.cos(a);
            p.rotation.y = a + Math.PI / 2;
        });
    }
    for (const a of [.06, .23, 1.08, 1.92, 2.12, 3.14, 3.97, 4.93, 5.13]) {
        orbit(person(0, .135, 0, 0, true, a === .23 ? .76 : 1), a, 3.063);
    }
    orbit(pet(0, .135, 0, 0, ochre, false, true), 1.22, 2.856);
    orbit(pet(0, .135, 0, 0, milk, false, true), 3.29, 2.856);
    // Each bridge has its own pair of lanes and rounded turns.
    for (const [i, x] of [-8.83, -4.4, 0, 4.4, 8.83].entries()) {
        for (let j = 0; j < 2; j++) {
            const p = person(x, .29, 0, 0, true, j ? .85 : 1);
            motion.push(t => {
                const a = t * (.66 + i * .027) + i * 1.74 + j * Math.PI;
                p.position.set(x + .31 * Math.cos(a), .29, 7.88 + 1.057 * Math.sin(a));
                p.rotation.y = Math.atan2(-.31 * Math.sin(a), 1.057 * Math.cos(a));
            });
        }
    }
    for (const s of [-1, 1]) {
        person(s * 1.08, .078, 6.38, -.7 * s);
        person(s * 2.15, .078, 6.28, -1.26 * s, false, .82);
        pet(s * 1.63, .078, 6.41, -s * 1.34, s > 0 ? 0xb27338 : 0x545463);
        pet(s * 1.51, .403, 5.95, .53 * s, s > 0 ? 0xd98024 : 0x79788b, true);
        person(s * 1.32, .078, 11.55, s * 1.86);
        person(s * 2.04, .078, 11.54, -s * 1.86);
        pet(s * 1.67, .403, 11.16, -.56 * s, s > 0 ? milk : 0xda862d, true);
        person(s * 7.19, .078, -11.54, -s * 1.3);
        person(s * 6.68, .078, -11.65, s * 1.1);
        for (const dx of [.28, .72]) {
            person(s * dx, .114, s * 5, s > 0 ? Math.PI : 0);
            person(s > 0 ? 5 : -3.8, .114, -dx, s > 0 ? -1.57 : 1.57);
        }
    }
    person(6.31, .078, 2.166, 1.43);
    pet(6.85, .078, 2.23, -1.4, 0xe4ac5a);
    pet(6.52, .403, 1.63, .4, 0x50495e, true);
    person(7.21, .078, -5.57, -2.43);
    person(6.29, .078, -5.66, 2.43);
    pet(6.83, .078, -5.65, 1.6, milk);
    // Pigeons peck in the gaps between the plaza hedges and the crossings.
    for (const [x, z] of [[-.94, 3.42], [-.72, 3.56], [.85, -3.49], [3.47, -.72], [3.58, -.93]]) {
        const pigeon = actor('Taube', x, .07, z, x * 4, 1);
        oval(pigeon, 0x7986a0, 0, .107, 0, .154, .143, .228);
        const neck = node(pigeon, 0, .128, .06);
        oval(neck, 0x335463, 0, .082, .023, .112, .124, .112);
        block(neck, ochre, 0, .074, .089, .039, .035, .066);
        for (const side of [-1, 1]) block(pigeon, ochre, side * .034, .032, 0, .014, .062, .021);
        motion.push(t => neck.rotation.x = 1.53 * Math.max(0, Math.sin(t * 3.3 + z * 7)));
    }
    // Mallards and ducklings stay in the water between bridge piers.
    for (const x of [-6.6, -2.2, 2.2, 6.6]) {
        for (let i = 0; i < 3; i++) {
            const duck = actor('Ente', x, .082, 0, 0, i ? .64 : 1);
            oval(duck, i ? ochre : 0x98633c, 0, .056, 0, .232, .167, .377);
            oval(duck, i ? 0xffda49 : 0x097561, 0, .184, .131, .154, .161, .154);
            block(duck, 0xff8616, 0, .174, .225, .099, .038, .107);
            motion.push(t => {
                const a = .59 * t + x - i * .56;
                duck.position.set(x + .99 * Math.sin(a), .084 + .008 * Math.cos(5 * a), 7.88 + .578 * Math.cos(a));
                duck.rotation.y = Math.atan2(.99 * Math.cos(a), -.578 * Math.sin(a));
            });
        }
    }
    for (let i = 0; i < 5; i++) {
        const gull = actor('Möwe', 0, 0, 0, 0, .94);
        oval(gull, milk, 0, 0, 0, .126, .15, .376);
        oval(gull, milk, 0, .053, .165, .132, .134, .133);
        cone(gull, ochre, 0, .047, .263, .063, .113, .067).rotation.x = Math.PI / 2;
        for (const s of [-1, 1]) {
            const wing = node(gull);
            oval(wing, milk, s * .182, .021, 0, .385, .064, .165);
            oval(wing, navy, s * .387, .016, -.059, .17, .044, .085);
            motion.push(t => wing.rotation.z = s * (.21 + .63 * Math.sin(7 * t + i) * (.5 + .5 * Math.cos(t + i))));
        }
        motion.push(t => {
            const a = .23 * t + i * .111;
            gull.position.set(6.88 * Math.sin(a), 2.19 + i * .18 + .16 * Math.cos(a * 5), 7.88 + .677 * Math.cos(a) + .17 * (i % 2));
            gull.rotation.y = Math.atan2(6.88 * Math.cos(a), -.677 * Math.sin(a));
        });
    }
    const material = new T.MeshStandardMaterial({ roughness: .88, flatShading: true });
    const meshes = [new T.IcosahedronGeometry(.5, 1), new T.BoxGeometry(), new T.ConeGeometry(.5, 1, 6)].map((geometry, i) => {
        const mesh = new T.InstancedMesh(geometry, material, batches[i].length);
        mesh.name = 'Stadtleben';
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        mesh.boundingSphere = new T.Sphere(new T.Vector3(), 15);
        mesh.castShadow = mesh.receiveShadow = true;
        batches[i].forEach(({ color }, index) => mesh.setColorAt(index, new T.Color(color)));
        core.add(mesh);
        return mesh;
    });
    let time = 0;
    function update(dt) {
        time += dt;
        for (const move of motion) move(time);
        rigs.updateMatrixWorld();
        for (let i = 0; i < meshes.length; i++) {
            const mesh = meshes[i], batch = batches[i];
            for (let j = 0; j < batch.length; j++) mesh.setMatrixAt(j, batch[j].part.matrixWorld);
            mesh.instanceMatrix.needsUpdate = true;
        }
    }
    update(0);
    return update;
}
