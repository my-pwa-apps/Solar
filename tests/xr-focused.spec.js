import { expect, test } from '@playwright/test';
test('XR repeated snap, stationary grip, and haptic identity behave correctly', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Focused XR checks only need to run once.');
  await page.goto('/?emulate-vr');
  await page.waitForFunction(() => window.app?._experienceStarted, null, { timeout: 60_000 });

  const result = await page.evaluate(() => {
    const sm = window.app.sceneManager;
    sm.previousButtonStates = [{}, {}];
    sm._vrSnapCooldown = [false, false];
    sm._vrMovementLastTime = null;
    sm._vrTriggerPressed = { left: false, right: false };
    sm.vrSnapTurn = true;

    let now = 1000;
    const originalNow = performance.now;
    Object.defineProperty(performance, 'now', { configurable: true, value: () => now });
    sm.renderer.xr.isPresenting = true;
    sm.dolly.position.set(0, 0, 0);
    sm.dolly.rotation.set(0, 0, 0);
    sm.camera.position.set(0, 0, 0);
    sm.camera.lookAt(0, 0, -1);

    const rightSource = {
      handedness: 'right',
      gamepad: { axes: [0, 0, 1, 0], buttons: Array.from({ length: 6 }, () => ({ pressed: false })) }
    };
    const session = { inputSources: [rightSource] };
    sm.renderer.xr.getSession = () => session;

    sm.controllers = sm.controllers?.length ? sm.controllers : [
      { position: { x: 0, y: 0, z: 0 }, userData: {} },
      { position: { x: 0, y: 0, z: 0 }, userData: {} }
    ];
    sm.controllers[0].userData.handedness = 'left';
    sm.controllers[1].userData.handedness = 'right';
    sm.controllers[0].position.x = 0;
    sm.controllers[0].position.y = 0;
    sm.controllers[0].position.z = 0;
    sm.controllers[1].position.x = 0;
    sm.controllers[1].position.y = 0;
    sm.controllers[1].position.z = 0;

    sm.updateXRMovement();
    now += 100;
    rightSource.gamepad.axes = [0, 0, 0, 0];
    sm.updateXRMovement();
    const centeredCooldown = sm._vrSnapCooldown[1];
    now += 100;
    rightSource.gamepad.axes = [0, 0, 1, 0];
    sm.updateXRMovement();
    const snapYawAfterTwo = sm.dolly.rotation.y;

    sm.dolly.rotation.set(0, 0, 0);
    sm.controllers[0].position.x = 0.25;
    sm.controllers[0].position.y = 0;
    sm.controllers[0].position.z = 0;
    sm.grabRotateState.active = true;
    sm.grabRotateState.controllerIndex = 0;
    sm.grabRotateState.lastPosition.set(0, 0, 0);
    rightSource.gamepad.axes = [0, 0, 0, 0];
    session.inputSources = [];
    for (let i = 0; i < 12; i++) sm.updateXRMovement();
    const grabYawAfterStationary = sm.dolly.rotation.y;

    const pulses = { left: [], right: [] };
    const leftSource = {
      handedness: 'left',
      gamepad: { hapticActuators: [{ pulse: (intensity, duration) => pulses.left.push([intensity, duration]) }] }
    };
    const rightHapticSource = {
      handedness: 'right',
      gamepad: { hapticActuators: [{ pulse: (intensity, duration) => pulses.right.push([intensity, duration]) }] }
    };
    session.inputSources = [rightHapticSource, leftSource];
    sm.triggerVRHaptic(1, 0.4, 55);
    sm.triggerVRHaptic('left', 0.3, 40);

    Object.defineProperty(performance, 'now', { configurable: true, value: originalNow });
    sm.renderer.xr.isPresenting = false;

    return { snapYawAfterTwo, centeredCooldown, grabYawAfterStationary, pulses };
  });

  expect(Math.abs(result.snapYawAfterTwo)).toBeGreaterThan(Math.PI / 5);
  expect(result.centeredCooldown).toBe(false);
  expect(Math.abs(result.grabYawAfterStationary)).toBeLessThan(1);
  expect(result.pulses.right).toEqual([[0.4, 55]]);
  expect(result.pulses.left).toEqual([[0.3, 40]]);
});

test('VR controller grips support pan, tilt, and zoom', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Focused XR checks only need to run once.');
  await page.goto('/?emulate-vr');
  await page.waitForFunction(() => window.app?._experienceStarted, null, { timeout: 60_000 });

  const result = await page.evaluate(() => {
    const sm = window.app.sceneManager;
    const originalPresenting = sm.renderer.xr.isPresenting;
    const originalGetSession = sm.renderer.xr.getSession;
    const originalPanelVisible = sm.vrUIPanel.visible;
    const originalDollyPosition = sm.dolly.position.clone();
    const originalDollyRotation = sm.dolly.quaternion.clone();
    const originalCameraPosition = sm.camera.position.clone();
    const originalCameraQuaternion = sm.camera.quaternion.clone();
    const originalLaserFrame = sm._vrLaserFrame;
    const originalPickableObjects = window.app.solarSystemModule.pickableObjects;
    const [left, right] = sm.controllers;

    sm.renderer.xr.isPresenting = true;
    sm.renderer.xr.getSession = () => ({ inputSources: [] });
    sm.vrUIPanel.visible = false;
    sm._vrLaserFrame = 1;
    window.app.solarSystemModule.pickableObjects = [];
    sm.dolly.position.set(0, 0, 0);
    sm.dolly.quaternion.identity();
    sm.camera.position.set(0, 0, 0);
    sm.camera.quaternion.identity();
    sm._vrMovementLastTime = null;
    left.userData.handedness = 'left';
    right.userData.handedness = 'right';
    left.position.set(0, 0, 0);
    right.position.set(0, 0, 0);

    sm.onSqueezeStart(left, 0);
    left.position.y = 0.1;
    sm.updateXRMovement();
    const tilt = sm._vrPitchEuler.setFromQuaternion(sm.dolly.quaternion, 'YXZ').x;
    sm.onSqueezeEnd(left, 0);

    sm.dolly.position.set(0, 0, 0);
    sm.dolly.quaternion.identity();
    sm.camera.rotation.set(Math.PI / 4, 0, 0);
    sm.onSqueezeStart(right, 1);
    right.position.set(0.1, 0.1, -0.1);
    sm.updateXRMovement();
    const controllerPanZoom = sm.dolly.position.toArray();
    sm.onSqueezeEnd(right, 1);

    sm.renderer.xr.isPresenting = originalPresenting;
    sm.renderer.xr.getSession = originalGetSession;
    sm.vrUIPanel.visible = originalPanelVisible;
    sm._vrLaserFrame = originalLaserFrame;
    window.app.solarSystemModule.pickableObjects = originalPickableObjects;
    sm._vrMovementLastTime = null;
    sm.grabRotateState.active = false;
    sm.grabRotateState.controllerIndex = -1;
    sm.panState.active = false;
    sm.panState.controllerIndex = -1;
    sm.dolly.position.copy(originalDollyPosition);
    sm.dolly.quaternion.copy(originalDollyRotation);
    sm.camera.position.copy(originalCameraPosition);
    sm.camera.quaternion.copy(originalCameraQuaternion);
    left.position.set(0, 0, 0);
    right.position.set(0, 0, 0);
    return { tilt, controllerPanZoom };
  });

  expect(result.tilt).toBeGreaterThan(0.2);
  expect(result.controllerPanZoom.every(component => Math.abs(component) > 0.5)).toBe(true);
});

test('VR movement slows near object surfaces and remains fast in open space', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Focused XR checks only need to run once.');
  await page.goto('/?emulate-vr');
  await page.waitForFunction(() => window.app?._experienceStarted, null, { timeout: 60_000 });

  const result = await page.evaluate(() => {
    const sm = window.app.sceneManager;
    const solar = window.app.solarSystemModule;
    const originalObjects = solar.pickableObjects;
    const originalNow = performance.now;
    const originalSession = sm.renderer.xr.getSession;
    const originalPresenting = sm.renderer.xr.isPresenting;
    const originalPosition = sm.dolly.position.clone();
    const originalRotation = sm.dolly.quaternion.clone();
    const originalCameraPosition = sm.camera.position.clone();
    const originalCameraRotation = sm.camera.quaternion.clone();
    const originalLaserFrame = sm._vrLaserFrame;
    let now = 1000;
    Object.defineProperty(performance, 'now', { configurable: true, value: () => now });
    sm.renderer.xr.isPresenting = true;
    sm._vrLaserFrame = 1;
    sm.dolly.quaternion.identity();
    sm.camera.position.set(0, 0, 0);
    sm.camera.quaternion.identity();
    sm.grabRotateState.active = false;
    sm.panState.active = false;
    sm._vrRadialVisible = false;
    sm.vrStarshipMode = false;

    const source = (handedness, axes, button = -1) => ({
      handedness,
      gamepad: { axes, buttons: Array.from({ length: 6 }, (_, i) => ({ pressed: i === button })) }
    });
    const left = source('left', [0, -1]);
    const right = source('right', [0, -1]);
    const button = source('right', [0, 0], 5);
    const earth = solar.planets.earth;
    const hubble = solar.satellites.find(object => object.userData.nameKey === 'hubble');
    const measure = (object, clearance, input, headOffset = 0) => {
      solar.pickableObjects = [object];
      const position = object.getWorldPosition(sm._vrMovementObjectPos);
      const scale = object.getWorldScale(sm._vrMovementObjectScale);
      const radius = object.userData.radius * Math.max(scale.x, scale.y, scale.z);
      sm.dolly.position.set(position.x + radius + clearance, position.y - headOffset, position.z);
      sm.camera.position.set(0, headOffset, 0);
      sm.dolly.updateMatrixWorld(true);
      sm.renderer.xr.getSession = () => ({ inputSources: [input] });
      sm.previousButtonStates = [{}, {}];
      sm._vrMovementLastTime = now;
      const start = sm.dolly.position.clone();
      now += 100;
      sm.updateXRMovement();
      return sm.dolly.position.distanceTo(start);
    };
    const far = measure(earth, 100, left);
    const earthNear = measure(earth, 1, left);
    const earthCloser = measure(earth, 0.1, left);
    const hubbleNear = measure(hubble, 0.1, left, 1.6);
    const vertical = measure(hubble, 0.1, right, 1.6);
    const buttonVertical = measure(hubble, 0.1, button, 1.6);
    sm._vrViewRight.set(1, 0, 0);
    sm._vrViewUp.set(0, 1, 0);
    sm._vrViewForward.set(0, 0, -1);
    const start = sm.dolly.position.clone();
    sm._vrGrabDelta.set(0.1, 0, 0);
    sm._applyVRPanDelta(sm._vrGrabDelta);
    const grip = sm.dolly.position.distanceTo(start);

    solar.pickableObjects = originalObjects;
    Object.defineProperty(performance, 'now', { configurable: true, value: originalNow });
    sm.renderer.xr.getSession = originalSession;
    sm.renderer.xr.isPresenting = originalPresenting;
    sm.dolly.position.copy(originalPosition);
    sm.dolly.quaternion.copy(originalRotation);
    sm.camera.position.copy(originalCameraPosition);
    sm.camera.quaternion.copy(originalCameraRotation);
    sm._vrLaserFrame = originalLaserFrame;
    sm._vrMovementLastTime = null;
    return { far, earthNear, earthCloser, hubbleNear, vertical, buttonVertical, grip };
  });

  expect(result.far).toBeCloseTo(2.88, 5);
  expect(result.earthNear).toBeCloseTo(0.0576, 5);
  expect(result.earthCloser).toBeCloseTo(0.00576, 5);
  expect(result.hubbleNear).toBeCloseTo(0.00576, 5);
  expect(result.vertical).toBeCloseTo(0.0036, 5);
  expect(result.buttonVertical).toBeCloseTo(0.00288, 5);
  expect(result.grip).toBeCloseTo(0.0024, 5);
});

test('entering VR requests controller input without enabling hand tracking', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Focused XR checks only need to run once.');
  await page.addInitScript(() => {
    localStorage.setItem('space_voyage_onboarding_complete', 'true');
    localStorage.setItem('space_voyage_gesture_hints_seen', 'true');
    const session = {};
    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: {
        isSessionSupported: async mode => mode === 'immersive-vr',
        requestSession: async (mode, options) => {
          window.xrRequest = { mode, options };
          return session;
        }
      }
    });
  });
  await page.goto('/');
  await page.waitForFunction(() => window.app?._experienceStarted && document.querySelector('#loading')?.classList.contains('hidden'), null, { timeout: 60_000 });
  await page.evaluate(() => {
    window.app.sceneManager.renderer.xr.setSession = async session => {
      window.xrSessionAttached = Boolean(session);
    };
  });
  await page.locator('#VRButton').click();
  await expect.poll(() => page.evaluate(() => window.xrSessionAttached)).toBe(true);
  const request = await page.evaluate(() => window.xrRequest);
  expect(request.mode).toBe('immersive-vr');
  expect(request.options.optionalFeatures).not.toContain('hand-tracking');
  expect(request.options.requiredFeatures || []).not.toContain('hand-tracking');
});

test('XR locomotion displacement is approximately frame-rate independent', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Focused XR checks only need to run once.');
  await page.goto('/?emulate-vr');
  await page.waitForFunction(() => window.app?._experienceStarted, null, { timeout: 60_000 });

  const distances = await page.evaluate(() => {
    const sm = window.app.sceneManager;
    sm.renderer.xr.isPresenting = true;
    sm.controllers = sm.controllers?.length ? sm.controllers : [
      { position: { x: 0, y: 0, z: 0 }, userData: {} },
      { position: { x: 0, y: 0, z: 0 }, userData: {} }
    ];
    sm.controllers[0].userData.handedness = 'left';
    sm.controllers[1].userData.handedness = 'right';
    sm.grabRotateState.active = false;

    const leftSource = {
      handedness: 'left',
      gamepad: {
        axes: [0, -1, 0, 0],
        buttons: Array.from({ length: 6 }, () => ({ pressed: false }))
      }
    };
    sm.renderer.xr.getSession = () => ({ inputSources: [leftSource] });

    const originalNow = performance.now;
    const run = (hz) => {
      let now = 5000;
      Object.defineProperty(performance, 'now', { configurable: true, value: () => now });
      sm.dolly.position.set(0, 0, 0);
      sm.dolly.rotation.set(0, 0, 0);
      sm.camera.position.set(0, 0, 0);
      sm.camera.lookAt(0, 0, -1);
      sm._vrMovementLastTime = null;
      sm.previousButtonStates = [{}, {}];
      sm._vrRadialVisible = false;
      const start = sm.dolly.position.clone();
      for (let i = 0; i < hz; i++) {
        now += 1000 / hz;
        sm.updateXRMovement();
      }
      return sm.dolly.position.distanceTo(start);
    };

    const at72 = run(72);
    const at120 = run(120);
    Object.defineProperty(performance, 'now', { configurable: true, value: originalNow });
    sm.renderer.xr.isPresenting = false;
    return { at72, at120 };
  });

  expect(distances.at72).toBeGreaterThan(0);
  expect(distances.at120).toBeGreaterThan(0);
  expect(Math.abs(distances.at72 - distances.at120) / Math.max(distances.at72, distances.at120)).toBeLessThan(0.05);
});

test('VR speed feedback is mode-aware and localized', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Focused XR checks only need to run once.');
  await page.goto('/?emulate-vr');
  await page.waitForFunction(() => window.app?._experienceStarted, null, { timeout: 60_000 });

  const result = await page.evaluate(async () => {
    const sm = window.app.sceneManager;
    const app = window.app;
    const nl = (await import('/src/locales/nl.js')).default;
    document.documentElement.lang = 'nl';
    window.t = (key) => nl[key] || key;

    app.solarSystemModule.scientificMode = false;
    app.uiManager.setSpeedMode('educational');
    sm.handleVRAction('speed10');
    const educationalFastStatus = sm.vrStatusMessage;
    const educationalFastTime = app.timeSpeed;
    sm.handleVRAction('speed100');
    const educationalStatus = sm.vrStatusMessage;
    const educationalTime = app.timeSpeed;

    app.solarSystemModule.scientificMode = true;
    app.uiManager.setSpeedMode('scientific');
    sm.handleVRAction('speed10');
    const scientificFastStatus = sm.vrStatusMessage;
    const scientificFastTime = app.timeSpeed;
    sm.handleVRAction('speed100');
    const scientificStatus = sm.vrStatusMessage;
    const scientificTime = app.timeSpeed;

    const catalogBefore = sm.getVRNavCatalog();
    const earthLabelNl = catalogBefore.find(c => c.id === 'solar').items.find(i => i.id === 'earth').label;
    return {
      educationalFastStatus, educationalFastTime, educationalStatus, educationalTime,
      scientificFastStatus, scientificFastTime, scientificStatus, scientificTime,
      earthLabelNl
    };
  });

  expect(result.educationalStatus).toContain('10');
  expect(result.educationalStatus).not.toContain('525960');
  expect(result.educationalStatus).not.toContain('525,960');
  expect(result.educationalTime).toBe(10);
  expect(result.educationalFastTime).toBeCloseTo(5);
  expect(result.educationalFastStatus).toContain('(5×,');
  expect(result.scientificStatus).toContain(String(Math.round(result.scientificTime)));
  expect(result.scientificTime).toBeGreaterThan(10);
  expect(result.scientificFastTime).toBeCloseTo(10);
  expect(result.earthLabelNl).not.toContain('Earth');
});

test('XR large-list raycasting reuses its candidate buffer', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Focused XR checks only need to run once.');
  await page.goto('/?emulate-vr');
  await page.waitForFunction(() => window.app?._experienceStarted, null, { timeout: 60_000 });

  const result = await page.evaluate(() => {
    const sm = window.app.sceneManager;
    const module = window.app.solarSystemModule;
    const originalTargets = module.pickableObjects;
    const originalControllers = sm.controllers;
    const controller = originalControllers[0];
    const originalLaserVisible = controller.userData.laserMesh.visible;
    const originalPresenting = sm.renderer.xr.isPresenting;
    const originalFrame = sm._vrLaserFrame;
    const originalPanelVisible = sm.vrUIPanel.visible;
    const originalIntersectObjects = sm._vrRaycaster.intersectObjects;
    const targets = Array.from({ length: 81 }, () => new sm.dolly.constructor());
    module.pickableObjects = targets;
    sm.controllers = [controller];
    controller.userData.laserMesh.visible = true;
    sm.renderer.xr.isPresenting = true;
    sm.lasersVisible = true;
    sm.vrUIPanel.visible = true;
    sm._vrRaycaster.intersectObjects = () => [];
    sm._vrLaserFrame = 0;

    sm.updateLaserPointers();
    const buffer = sm._vrPickTargets;
    const initialCount = buffer.length;
    targets[0].visible = false;
    sm._vrLaserFrame = 0;
    sm.updateLaserPointers();

    const result = {
      reused: sm._vrPickTargets === buffer,
      initialCount,
      updatedCount: sm._vrPickTargets.length
    };
    module.pickableObjects = originalTargets;
    sm.controllers = originalControllers;
    controller.userData.laserMesh.visible = originalLaserVisible;
    sm.renderer.xr.isPresenting = originalPresenting;
    sm._vrLaserFrame = originalFrame;
    sm.vrUIPanel.visible = originalPanelVisible;
    sm._vrRaycaster.intersectObjects = originalIntersectObjects;
    return result;
  });

  expect(result.reused).toBe(true);
  expect(result.initialCount).toBe(81);
  expect(result.updatedCount).toBe(80);
});

test('Quest Browser is classified as mobile before renderer settings are chosen', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Quest user-agent coverage runs once.');

  const context = await browser.newContext();
  await context.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'userAgent', {
      configurable: true,
      get: () => 'Mozilla/5.0 (X11; Linux x86_64; Quest 3) OculusBrowser/157.0 VR Safari/537.36'
    });
  });
  const page = await context.newPage();
  await page.goto('/');
  await page.waitForFunction(() => window.app?._experienceStarted, null, { timeout: 60_000 });

  const settings = await page.evaluate(async () => {
    const { IS_MOBILE, CONFIG } = await import('/src/modules/utils.js');
    return {
      mobile: CONFIG.RENDERER.logarithmicDepthBuffer === false,
      isMobile: IS_MOBILE,
      antialias: window.app.sceneManager.renderer.getContext().getContextAttributes().antialias,
      segments: CONFIG.QUALITY.sphereSegments
    };
  });
  await context.close();

  expect(settings).toMatchObject({
    mobile: true,
    isMobile: true,
    antialias: false,
    segments: 32
  });
});

test('VR grip-inspect selects through the normal focus path and tracks the target', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Focused XR checks only need to run once.');
  await page.goto('/?emulate-vr');
  await page.waitForFunction(() => window.app?._experienceStarted, null, { timeout: 60_000 });

  const result = await page.evaluate(() => {
    const app = window.app;
    const sm = app.sceneManager;
    const solar = app.solarSystemModule;
    const vesta = app.findObjectByNavigationValue('vesta');
    sm.teleportVRToObject(app.findObjectByNavigationValue('earth'));
    const originals = [sm.renderer.xr.isPresenting, sm.renderer.xr.getSession, sm._vrRaycaster.intersectObjects, sm.vrUIPanel.visible];
    sm.renderer.xr.isPresenting = true;
    sm.renderer.xr.getSession = () => ({ inputSources: [{ gamepad: { buttons: [{ pressed: true }, { pressed: true }] } }] });
    sm._vrRaycaster.intersectObjects = () => [{ object: vesta }];
    sm.vrUIPanel.visible = false;
    sm.onSelectStart(sm.controllers[0], 0);
    const world = vesta.getWorldPosition(sm.dolly.position.clone());
    const state = {
      tracked: sm._vrTrackedObject === vesta,
      focused: solar.focusedObject === vesta,
      distance: sm.dolly.position.distanceTo(world) / (vesta.userData.radius || 1)
    };
    [sm.renderer.xr.isPresenting, sm.renderer.xr.getSession, sm._vrRaycaster.intersectObjects, sm.vrUIPanel.visible] = originals;
    sm._vrTrackedObject = null;
    return state;
  });

  expect(result.tracked).toBe(true);
  expect(result.focused).toBe(true);
  expect(result.distance).toBeCloseTo(2.5, 3);
});

test('VR near plane stays panel-safe and XR tracking follows moving targets', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Focused XR checks only need to run once.');
  await page.goto('/?emulate-vr');
  await page.waitForFunction(() => window.app?._experienceStarted, null, { timeout: 60_000 });

  const result = await page.evaluate(() => {
    const app = window.app;
    const sm = app.sceneManager;
    const originalPresenting = sm.renderer.xr.isPresenting;
    const originalGetSession = sm.renderer.xr.getSession;
    const originalLaserFrame = sm._vrLaserFrame;
    const originalControllers = sm.controllers;
    const originalLasersVisible = sm.lasersVisible;
    const originalMenuVisible = sm.vrUIPanel.visible;
    const originalDolly = sm.dolly.position.clone();

    sm.renderer.xr.isPresenting = true;
    sm.renderer.xr.getSession = () => ({ inputSources: [] });
    sm.controllers = [];
    sm.lasersVisible = true;
    sm.vrUIPanel.visible = true;
    sm._vrLaserFrame = 15;

    const sun = app.findObjectByNavigationValue('sun');
    sm.teleportVRToObject(sun);
    const nearAfterSunTeleport = sm.camera.near;
    sm.updateLaserPointers();
    const counterAfterMenuFrame = sm._vrLaserFrame;
    sm.updateXRMovement();
    const nearAfterDynamicUpdate = sm.camera.near;

    const earth = app.findObjectByNavigationValue('earth');
    sm.teleportVRToObject(earth);
    const dollyBeforeMotion = sm.dolly.position.clone();
    const earthBeforeMotion = earth.getWorldPosition(new earth.position.constructor());
    earth.position.x += 0.25;
    const earthAfterMotion = earth.getWorldPosition(new earth.position.constructor());
    const expectedDelta = earthAfterMotion.sub(earthBeforeMotion);
    sm.updateVRFocusTracking();
    const actualDelta = sm.dolly.position.clone().sub(dollyBeforeMotion);

    sm.renderer.xr.isPresenting = originalPresenting;
    sm.renderer.xr.getSession = originalGetSession;
    sm._vrLaserFrame = originalLaserFrame;
    sm.controllers = originalControllers;
    sm.lasersVisible = originalLasersVisible;
    sm.vrUIPanel.visible = originalMenuVisible;
    sm.dolly.position.copy(originalDolly);
    sm._vrTrackedObject = null;

    return {
      nearAfterSunTeleport,
      counterAfterMenuFrame,
      nearAfterDynamicUpdate,
      expectedDelta: expectedDelta.toArray(),
      actualDelta: actualDelta.toArray()
    };
  });

  expect(result.nearAfterSunTeleport).toBeLessThanOrEqual(0.1);
  expect(result.counterAfterMenuFrame).toBe(16);
  expect(result.nearAfterDynamicUpdate).toBeLessThanOrEqual(0.1);
  expect(result.actualDelta[0]).toBeCloseTo(result.expectedDelta[0], 5);
  expect(result.actualDelta[1]).toBeCloseTo(result.expectedDelta[1], 5);
  expect(result.actualDelta[2]).toBeCloseTo(result.expectedDelta[2], 5);
});

test('VR navigation keeps every desktop target reachable and fixes constellation pagination', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Focused XR checks only need to run once.');
  await page.goto('/?emulate-vr');
  await page.waitForFunction(() => window.app?._experienceStarted, null, { timeout: 60_000 });

  const result = await page.evaluate(() => {
    const sm = window.app.sceneManager;
    const categories = sm.getVRNavCatalog();
    const vrIds = new Set(categories.flatMap(category => category.items.map(item => item.id)));
    const desktopIds = Array.from(document.querySelectorAll('#object-dropdown option[value]'))
      .map(option => option.value)
      .filter(Boolean);

    const constellation = categories.find(category => category.id === 'constellations');
    sm.vrNavState.currentPage = 'navigate';
    sm.vrNavState.currentCategory = 'constellations';
    sm.vrNavState.scrollOffset = 0;
    const firstPageIds = constellation.items.slice(0, 16).map(item => item.id);
    sm.handleVRAction('scroll:next');
    const secondPageIds = constellation.items
      .slice(sm.vrNavState.scrollOffset, sm.vrNavState.scrollOffset + 16)
      .map(item => item.id);
    return {
      desktopCount: desktopIds.length,
      missingTargets: desktopIds.filter(id => !vrIds.has(id)),
      hasPageTwoStart: sm.vrNavState.scrollOffset === 16,
      duplicatePageTargets: secondPageIds.filter(id => firstPageIds.includes(id)),
      secondPageCount: secondPageIds.length
    };
  });

  expect(result.desktopCount).toBeGreaterThan(100);
  expect(result.missingTargets).toEqual([]);
  expect(result.hasPageTwoStart).toBe(true);
  expect(result.duplicatePageTargets).toEqual([]);
  expect(result.secondPageCount).toBeGreaterThan(0);
});

test('VR menu keeps long notes readable and controller hits unambiguous in every language', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Focused XR checks only need to run once.');
  await page.goto('/?emulate-vr');
  await page.waitForFunction(() => window.app?._experienceStarted, null, { timeout: 60_000 });

  const result = await page.evaluate(async () => {
    const sm = window.app.sceneManager;
    const ctx = sm.vrUIContext;
    const originalT = window.t;
    const originalFillText = ctx.fillText;
    const description = Array.from({ length: 240 }, (_, i) => `word${i}`).join(' ');
    sm.vrLastObjectInfo = {
      name: 'James Webb Space Telescope',
      type: 'Spacecraft',
      size: '13.2m long 4.2m diameter, 11,110 kg',
      description,
      funFact: 'Final fact remains visible.'
    };
    sm.vrNavState.currentPage = 'info';
    const renderedNotes = [];
    let captured = [];
    ctx.fillText = function (text, x, y, ...rest) {
      captured.push({ text: String(text), x, y, width: this.measureText(String(text)).width, align: this.textAlign });
      return originalFillText.call(this, text, x, y, ...rest);
    };
    const renderNotes = () => {
      captured = [];
      sm.drawVRMenu();
      renderedNotes.push(...captured.filter(item => item.x === sm._vrNotesOrigin.x && item.y >= sm._vrNotesOrigin.y).map(item => item.text));
    };
    renderNotes();
    const pageCount = sm._vrNotesPageCount;
    const firstButtons = sm.vrButtons.map(button => button.action);
    while (sm.vrNavState.notesPage + 1 < pageCount) {
      sm.handleVRAction('notes:next');
      renderNotes();
    }
    const lastButtons = sm.vrButtons.map(button => button.action);
    sm.handleVRAction('notes:prev');
    const previousPage = sm.vrNavState.notesPage;
    sm.vrLastObjectInfo = { name: 'Earth', description: 'Short notes.' };
    sm.drawVRMenu();
    const resetPage = sm.vrNavState.notesPage;

    ctx.font = '21px Arial';
    const longWord = 'unbroken'.repeat(30);
    const wrapped = sm._wrapVRText(ctx, `First paragraph.\n\n${longWord}`, 130);
    const wordFits = wrapped.every(line => ctx.measureText(line).width <= 130);
    const wordPreserved = wrapped.slice(2).join('') === longWord;

    sm.vrNavState.currentPage = 'controls';
    sm.drawVRMenu();
    const exit = sm.vrButtons.find(button => button.action === 'exitvr');
    const originalIntersect = sm._vrRaycaster.intersectObject;
    const originalSession = sm.renderer.xr.getSession;
    const originalAction = sm.handleVRAction;
    const originalFlash = sm.flashVRButton;
    const originalHaptic = sm.triggerVRHaptic;
    const originalVisible = sm.vrUIPanel.visible;
    let selectedAction;
    sm._vrRaycaster.intersectObject = () => [{
      uv: { x: (exit.x + exit.w / 2) / sm.vrUICanvas.width, y: 1 - (exit.y + 1) / sm.vrUICanvas.height }
    }];
    sm.renderer.xr.getSession = () => ({ inputSources: [] });
    sm.handleVRAction = action => { selectedAction = action; };
    sm.flashVRButton = () => {};
    sm.triggerVRHaptic = () => {};
    sm.vrUIPanel.visible = true;
    sm.onSelectStart(sm.controllers[0], 0);
    sm._vrRaycaster.intersectObject = originalIntersect;
    sm.renderer.xr.getSession = originalSession;
    sm.handleVRAction = originalAction;
    sm.flashVRButton = originalFlash;
    sm.triggerVRHaptic = originalHaptic;
    sm.vrUIPanel.visible = originalVisible;

    const app = window.app;
    const solar = app.solarSystemModule;
    const target = app.findObjectByNavigationValue('earth');
    const expectedInfo = { name: 'Earth', description: 'Earth details' };
    const originalMap = sm.vrQuickNavMap;
    const originalFocus = solar.focusOnObject;
    const originalGetInfo = solar.getObjectInfo;
    const originalTeleport = sm.teleportVRToObject;
    const originalOverlay = sm._showVRInfoOverlay;
    const originalUpdateInfo = app.uiManager.updateInfoPanel;
    const originalQuickNav = app.uiManager.setQuickNavValue;
    const originalPresenting = sm.renderer.xr.isPresenting;
    sm.vrQuickNavMap = new Map([['earth', target]]);
    solar.focusOnObject = () => {};
    solar.getObjectInfo = () => expectedInfo;
    sm.teleportVRToObject = () => {};
    sm._showVRInfoOverlay = () => {};
    app.uiManager.updateInfoPanel = () => {};
    app.uiManager.setQuickNavValue = () => {};
    sm.renderer.xr.isPresenting = true;
    sm.focusVRTarget('earth');
    const focusedInfo = sm.vrLastObjectInfo === expectedInfo && sm.vrNavState.currentPage === 'info';
    sm.vrQuickNavMap = originalMap;
    solar.focusOnObject = originalFocus;
    solar.getObjectInfo = originalGetInfo;
    sm.teleportVRToObject = originalTeleport;
    sm._showVRInfoOverlay = originalOverlay;
    app.uiManager.updateInfoPanel = originalUpdateInfo;
    app.uiManager.setQuickNavValue = originalQuickNav;
    sm.renderer.xr.isPresenting = originalPresenting;

    const languageResults = [];
    for (const language of ['en', 'nl', 'fr', 'de', 'es', 'pt']) {
      const translations = (await import(`./src/locales/${language}.js`)).default;
      window.t = key => translations[key] || key;
      for (const pageName of ['home', 'controls', 'navigate', 'info', 'time', 'help']) {
        sm.vrNavState.currentPage = pageName;
        sm.vrNavState.currentCategory = 'craft';
        captured = [];
        sm.drawVRMenu();
        const missed = sm.vrButtons.filter(button =>
          [button.y + 1, button.y + button.h / 2, button.y + button.h - 1].some(y =>
            sm._findVRButtonAt(button.x + button.w / 2, y)?.action !== button.action)
        ).map(button => button.action);
        const overflowing = [];
        for (const button of sm.vrButtons) {
          for (const text of captured) {
            if (text.y <= button.y || text.y >= button.y + button.h) continue;
            if (text.x < button.x || text.x > button.x + button.w) continue;
            const left = text.align === 'center' ? text.x - text.width / 2 : text.x;
            const right = text.align === 'center' ? text.x + text.width / 2 : text.x + text.width;
            if (left < button.x - 1 || right > button.x + button.w + 1) overflowing.push(button.action);
          }
        }
        languageResults.push({ language, pageName, missed, overflowing });
      }
    }
    window.t = originalT;
    ctx.fillText = originalFillText;
    return {
      pageCount, firstButtons, lastButtons, previousPage, resetPage, wordFits, wordPreserved, selectedAction, focusedInfo,
      notes: renderedNotes.join(' ').replace(/\s+/g, ' ').trim(),
      expectedNotes: `${description} 💡 Final fact remains visible.`,
      languageResults
    };
  });

  expect(result.pageCount).toBeGreaterThan(1);
  expect(result.firstButtons).toContain('notes:next');
  expect(result.firstButtons).not.toContain('notes:prev');
  expect(result.lastButtons).toContain('notes:prev');
  expect(result.lastButtons).not.toContain('notes:next');
  expect(result.previousPage).toBe(result.pageCount - 2);
  expect(result.resetPage).toBe(0);
  expect(result.wordFits).toBe(true);
  expect(result.wordPreserved).toBe(true);
  expect(result.selectedAction).toBe('exitvr');
  expect(result.focusedInfo).toBe(true);
  expect(result.notes).toBe(result.expectedNotes);
  for (const entry of result.languageResults) {
    expect(entry.missed, `${entry.language} ${entry.pageName} hit targets`).toEqual([]);
    expect(entry.overflowing, `${entry.language} ${entry.pageName} text bounds`).toEqual([]);
  }
});

test('VR teleport faces illuminated worlds and constellation selections stay near the solar origin', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Focused XR checks only need to run once.');
  await page.goto('/?emulate-vr');
  await page.waitForFunction(() => window.app?._experienceStarted, null, { timeout: 60_000 });

  const result = await page.evaluate(() => {
    const app = window.app;
    const sm = app.sceneManager;
    const module = app.solarSystemModule;
    const originalPresenting = sm.renderer.xr.isPresenting;
    const originalDolly = sm.dolly.position.clone();
    const originalDollyRotation = sm.dolly.quaternion.clone();
    const originalNear = sm.camera.near;
    const originalConstellationVisibility = module.constellationsVisible;

    sm.renderer.xr.isPresenting = true;
    const earth = app.findObjectByNavigationValue('earth');
    sm.teleportVRToObject(earth);
    const earthPosition = earth.getWorldPosition(new earth.position.constructor());
    const dollyPosition = sm.dolly.getWorldPosition(new earth.position.constructor());
    const toCamera = dollyPosition.sub(earthPosition).normalize();
    const toSun = earthPosition.clone().negate().normalize();
    const illuminationDot = toCamera.dot(toSun);

    const orion = app.findObjectByNavigationValue('constellation-orion');
    module.toggleConstellations(false);
    sm.teleportVRToObject(orion);
    const constellationCenter = new earth.position.constructor(
      orion.userData.centerPosition.x,
      orion.userData.centerPosition.y,
      orion.userData.centerPosition.z
    );
    const forward = new earth.position.constructor(0, 0, -1)
      .applyQuaternion(sm.dolly.quaternion);
    const towardConstellation = constellationCenter
      .sub(sm.dolly.getWorldPosition(new earth.position.constructor()))
      .normalize();
    const constellationAngle = forward.angleTo(towardConstellation);
    const constellationVisible = module.constellationsVisible && orion.visible;
    const constellationDistanceFromOrigin = sm.dolly.position.length();

    sm.renderer.xr.isPresenting = originalPresenting;
    sm.dolly.position.copy(originalDolly);
    sm.dolly.quaternion.copy(originalDollyRotation);
    sm.camera.near = originalNear;
    sm.camera.updateProjectionMatrix();
    module.toggleConstellations(originalConstellationVisibility);
    sm._vrTrackedObject = null;

    return {
      illuminationDot,
      constellationAngle,
      constellationVisible,
      constellationDistanceFromOrigin
    };
  });

  expect(result.illuminationDot).toBeGreaterThan(0.5);
  expect(result.constellationAngle).toBeLessThan(0.15);
  expect(result.constellationVisible).toBe(true);
  expect(result.constellationDistanceFromOrigin).toBeLessThan(250);
});

test('VR object details reuse formatted measurements and show orbital periods', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Focused XR checks only need to run once.');
  await page.goto('/?emulate-vr');
  await page.waitForFunction(() => window.app?._experienceStarted, null, { timeout: 60_000 });

  const info = await page.evaluate(() => {
    const app = window.app;
    return app.solarSystemModule.getObjectInfo(app.findObjectByNavigationValue('earth'));
  });

  expect(info.distance).toContain('AU');
  expect(info.distance).not.toMatch(/\bAU\s+AU\b/);
  expect(info.size).toMatch(/\bkm\b/);
  expect(info.size).not.toMatch(/\bkm\s+km\b/);
  expect(info.orbitalPeriodDays).toBeGreaterThan(300);
  expect(info.rotationPeriodHours).toBeGreaterThan(0);
});

test('VR settings toggle the real star map and hovering highlights only one button', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Focused XR checks only need to run once.');
  await page.goto('/?emulate-vr');
  await page.waitForFunction(() => window.app?._experienceStarted, null, { timeout: 60_000 });

  await page.evaluate(() => {
    const sm = window.app.sceneManager;
    sm.vrNavState.currentPage = 'controls';
    sm.drawVRMenu();
    sm.handleVRAction(sm.vrButtons.find(button => button.action === 'starmap').action);
  });
  await page.waitForFunction(() => window.app.solarSystemModule.starMap?.mesh?.visible, null, { timeout: 60_000 });

  const result = await page.evaluate(() => {
    const sm = window.app.sceneManager;
    const module = window.app.solarSystemModule;
    sm.vrNavState.currentPage = 'home';
    sm.drawVRMenu();
    const craft = sm.vrButtons.filter(button => button.action === 'cat:craft');
    const [sidebar] = craft;
    const uv = { x: (sidebar.x + sidebar.w / 2) / sm.vrUICanvas.width, y: 1 - (sidebar.y + sidebar.h / 2) / sm.vrUICanvas.height };
    const originalIntersect = sm._intersectVRMenu;
    const originalPresenting = sm.renderer.xr.isPresenting;
    const originalSession = sm.renderer.xr.getSession;
    sm._intersectVRMenu = () => ({ uv, distance: 2 });
    sm.renderer.xr.isPresenting = true;
    sm.renderer.xr.getSession = () => ({ inputSources: [] });
    sm.vrUIPanel.visible = true;
    sm.controllers[0].userData.laserMesh.visible = true;
    sm.lasersVisible = true;
    sm.updateLaserPointers();
    const hover = sm.vrHover && { action: sm.vrHover.action, x: sm.vrHover.x, y: sm.vrHover.y };
    sm._intersectVRMenu = originalIntersect;
    sm.renderer.xr.isPresenting = originalPresenting;
    sm.renderer.xr.getSession = originalSession;
    return {
      hover,
      expectedHover: { action: 'cat:craft', x: sidebar.x, y: sidebar.y },
      craftButtons: craft.length,
      randomStars: module.starfield.visible,
      settingsChecked: document.getElementById('star-map-toggle').checked
    };
  });

  expect(result.craftButtons).toBe(2);
  expect(result.hover).toEqual(result.expectedHover);
  expect(result.randomStars).toBe(false);
  expect(result.settingsChecked).toBe(true);

  // AR clears the background: the map hides and random stars take over.
  await page.evaluate(() => { window.app.sceneManager.scene.background = null; });
  await page.waitForFunction(() => {
    const module = window.app.solarSystemModule;
    return !module.starMap.mesh.visible && module.starfield.visible;
  });
});

test('VR home, sidebar and cards open the matching destination list', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Focused XR checks only need to run once.');
  await page.goto('/?emulate-vr');
  await page.waitForFunction(() => window.app?._experienceStarted, null, { timeout: 60_000 });

  const results = await page.evaluate(() => {
    const sm = window.app.sceneManager;
    sm.vrNavState.currentPage = 'home';
    sm.drawVRMenu();
    const actions = [...new Set(sm.vrButtons.map(button => button.action).filter(action => action.startsWith('cat:')))];
    return actions.map(action => {
      sm.vrNavState.currentPage = 'home';
      sm.handleVRAction(action);
      sm.drawVRMenu();
      const items = sm.getVRNavCatalog().find(category => category.id === action.slice(4)).items;
      return {
        action,
        page: sm.vrNavState.currentPage,
        listed: sm.vrButtons.some(button => button.action === `navigate-to:${items[0].id}`)
      };
    });
  });

  expect(results.length).toBe(7);
  expect(results.filter(result => result.page !== 'navigate' || !result.listed)).toEqual([]);
});

test.describe('without a service worker', () => {
  // Playwright routing cannot see requests made by a service worker.
  test.use({ serviceWorkers: 'block' });

  test('a failed star map download keeps random stars and unchecks the setting', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Focused XR checks only need to run once.');
    await page.route('**/textures/stars/**', route => route.abort());
    await page.goto('/?emulate-vr');
    await page.waitForFunction(() => window.app?._experienceStarted, null, { timeout: 60_000 });

    const result = await page.evaluate(async () => {
      const outcome = await window.app.setStarMap(true);
      const module = window.app.solarSystemModule;
      return {
        outcome,
        randomStars: module.starfield.visible,
        enabled: module.starMapEnabled,
        checked: document.getElementById('star-map-toggle').checked,
        status: document.getElementById('star-map-status').textContent
      };
    });

    expect(result).toMatchObject({ outcome: 'failed', randomStars: true, enabled: false, checked: false });
    expect(result.status.length).toBeGreaterThan(0);
  });
});

