# PHYSESCS: Interactive Physics 101 Game

## 1. Introduction

PHYSESCS is a browser-based educational game that connects familiar keyboard concepts with basic mechanics in Physics 101. The name combines **PHYS**ics with keyboard keys: **Enter** calibrates the player, **Shift** represents vehicle movement and vectors, and **Ctrl** represents balance and tension control. The game turns textbook calculations into short interactive tasks instead of only presenting formulas.

The campaign has three levels:

1. **Enter — Measurement:** citizen profile, height and mass calibration, unit conversion, weight, and BMI.
2. **Shift — Vectors:** vehicle motion along a four-leg route, displacement, average speed, and average velocity.
3. **Ctrl — Tension Forces:** tightrope balance using sag, rope tension, torque, and stability calculations.

The main journey is implemented as **Level 1 → Level 2 → Level 3**. The player begins at the welcome screen, completes each level, receives a scored result card with plugged-in formulas, and then advances to the next level. The final summary combines the three scores and awards stars.

## 2. Programming Language and Tools

- **HTML5:** application structure and the welcome, level, result, and campaign screens in `index.html`.
- **CSS:** visual design, responsive layouts, keycaps, cards, buttons, and WCAG contrast tokens in `style.css`.
- **JavaScript ES Modules:** application logic, game controllers, physics calculations, state, rendering, and input handling.
- **HTML Canvas 2D API:** 1280 × 720 logical drawing for rulers, vehicles, vectors, rope, and the tightrope scene.
- **Pointer Events and keyboard events:** mouse, touch, and keyboard controls through `js/core/input.js`.
- **Node.js built-in test runner:** formula verification in `tests/physics.test.js`.
- **Node.js contrast audit:** accessibility verification in `tools/contrast-check.js`.
- **VS Code:** source editing and project organization.
- **npx serve:** local static HTTP development server.
- **Browser requestAnimationFrame:** fixed-timestep simulation and responsive visual rendering.
- **Vercel:** static hosting configuration through `vercel.json`.

## 3. Major Physics 101 Topics Covered

The game is organized around the following mechanics topics:

- Measurement and unit conversion
- Mass, weight force, and gravitational acceleration
- Body Mass Index
- Vector components and vector addition
- Distance, displacement, speed, and velocity
- One-dimensional kinematics
- Newtonian force and equilibrium
- Torque and rotational balance
- Static tension and rope geometry
- Moment of inertia and angular acceleration
- Scoring based on formula accuracy and physical performance

These topics are mainly connected to the source locations below:

- `js/core/physics.js`: reusable formulas
- `js/constants.js`: physical constants and level settings
- `levels/level1-enter.js`: measurement and forces
- `levels/level2-shift.js`: vectors and kinematics
- `levels/level3-ctrl.js`: tension, torque, and balance
- `js/core/scoring.js`: score and star calculations

## 4. System Architecture and Algorithms

### 4.1 Application Flow

**File locations:** `js/main.js`, `js/core/state.js`, `js/core/ui.js`

The application starts with `PhysescsApp`, which initializes the asset loader, canvas renderer, input manager, game loop, dialogue system, and saved state. It launches levels sequentially and destroys one level controller before loading the next. Level results are stored in browser `localStorage`, and the campaign summary reads the best saved score for each level.

### 4.2 Fixed-Timestep Game Loop

**File location:** `js/core/game-loop.js`

The game uses a fixed simulation step of 1/120 second. The browser frame time is accumulated and processed in repeated fixed updates. This keeps speed, acceleration, braking, and rope balance calculations consistent across different monitor frame rates. Frame delta time is clamped to prevent large jumps after browser lag or a hidden tab.

### 4.3 Shared Physics Library

**File location:** `js/core/physics.js`

The physics functions provide one source of truth for conversions, vectors, kinematics, weight, and rope equations. This separation lets the level controllers focus on gameplay while unit tests verify the calculations independently.

### 4.4 Input and Accessibility

**File location:** `js/core/input.js`; `style.css`; `tools/contrast-check.js`

Keyboard, touch, pointer, and device-tilt events are converted into abstract actions such as throttle, brake, balance left, balance right, and forward movement. The interface also includes visible focus states, minimum touch targets, hidden/visible state control, reduced-motion support, and a WCAG contrast audit.

## 5. Level 1 — Enter: Measurement

**File location:** `levels/level1-enter.js`  
**Physics and constants:** `js/core/physics.js`, `js/constants.js`  
**Major concepts:** pixel scaling, unit conversion, integer mass, weight force, BMI, and numerical accuracy

### 5.1 Concept

This level teaches the player to measure and convert physical quantities. The height calibration ruler uses 7 logical pixels per inch. The player enters a name and age, adjusts height, places weight denominations on a scale, and estimates the mass of a mystery crate.

### 5.2 Algorithm

1. Convert ruler pixels to inches using $h_{in}=h_{px}/7$.
2. Convert inches to centimeters and meters using $h_{cm}=h_{in}\times2.54$ and $h_m=h_{in}\times0.0254$.
3. Sum mass denominations in integer grams, then divide the total by 1000 to obtain kilograms.
4. Calculate weight force using $W=mg$, with $g=9.81\,m/s^2$.
5. Calculate BMI using $BMI=m/h^2$.
6. Grade crate accuracy using $100-|m_{measured}-m_{true}|/m_{true}\times100$, clamped between 0 and 100.
7. Combine crate accuracy, quiz answers, and reset efficiency into a raw 100-point score.

### 5.3 Level 1 Result

The supplied sample result registered Janna Barrios at 62.0 inches, which is 5 feet 2.0 inches. The corresponding metric values are:

- Height: $434\,px\div7\,px/in=62.0\,in$
- Metric height: $62.0\times2.54=157.5\,cm=1.575\,m$
- Mass: $45.05\,kg$
- Weight: $45.05\times9.81=441.94\,N$
- BMI: $45.05/(1.575)^2=18.2\,kg/m^2$, classified as Underweight

The crate result showed 99.8% accuracy against a true mass of 12.68 kg. These values produced a complete result of 100/100 with 3 stars.

[Figure 2. Insert the Level 1 result-card screenshot here.]

## 6. Level 2 — Shift: Vectors and Motion

**File location:** `levels/level2-shift.js`  
**Physics and constants:** `js/core/physics.js`, `js/constants.js`  
**Major concepts:** vector components, displacement, distance, average speed, average velocity, and 1D kinematics

### 6.1 Concept

The player drives from HOME (A) to SCHOOL (B) along a four-leg route. The route is 800 m East, 600 m North, 500 m East, and 300 m South. The level distinguishes scalar distance, which totals every meter traveled, from vector displacement, which only measures the straight-line change in position.

### 6.2 Algorithm

1. Convert gear speeds from km/h to m/s and integrate speed with acceleration and braking.
2. Resolve each route leg using $v_x=v\cos\theta$ and $v_y=v\sin\theta$.
3. Sum the leg vectors to obtain resultant displacement.
4. Calculate magnitude using $|R|=\sqrt{R_x^2+R_y^2}$.
5. Calculate direction using $\theta=\operatorname{atan2}(R_y,R_x)$.
6. Calculate average speed using $v_{avg}=d/t$.
7. Calculate average velocity using $\vec v_{avg}=\vec R/t$.
8. Score arrival precision, turn compliance, completion time, quiz answers, and braking.

### 6.3 Level 2 Result

The route vectors sum to:

- $R_x=800+500=1300\,m$
- $R_y=600-300=300\,m$
- Total distance: $800+600+500+300=2200\,m$
- Displacement magnitude: $\sqrt{1300^2+300^2}=1334.2\,m$
- Direction: $\operatorname{atan2}(300,1300)=13.0^\circ$ north of east

In the supplied run, the vehicle parked 10.0 m from School (B) after 191.2 s. Therefore:

- Average speed: $2200/191.2=11.51\,m/s$
- Average velocity magnitude: $1334.2/191.2=6.98\,m/s$

The average speed is larger because it uses the full route distance. The average velocity is smaller because it uses only net displacement. The sample result was 81/100 with 2 stars.

[Figure 3. Insert the Level 2 result-card screenshot here.]

## 7. Level 3 — Ctrl: Tension Forces and Balance

**File location:** `levels/level3-ctrl.js`  
**Physics and constants:** `js/core/physics.js`, `js/constants.js`  
**Major concepts:** static equilibrium, sag geometry, rope tension, torque, moment of inertia, and rotational balance

### 7.1 Concept

The player crosses a sagging rope while carrying a balance pole. The walker, pole, rope position, and random disturbances interact continuously. Excess tilt or rope tension ends the attempt and requires a retry.

### 7.2 Algorithm

1. Calculate total mass:

   $m=m_{player}+m_{pole}$

2. Calculate total weight:

   $W=mg$

3. Solve the fixed-rope equation numerically using bisection:

   $\sqrt{x^2+s^2}+\sqrt{(L-x)^2+s^2}=L_{rope}$

4. Calculate rope angles:

   $\phi_1=\tan^{-1}(s/x)$  
   $\phi_2=\tan^{-1}(s/(L-x))$

5. Calculate left and right rope tensions from vertical equilibrium:

   $T_1=W\cos\phi_2/\sin(\phi_1+\phi_2)$  
   $T_2=W\cos\phi_1/\sin(\phi_1+\phi_2)$

6. Calculate moment of inertia:

   $I=m_wl^2+(1/12)m_pL^2$

7. Integrate tilt using angular acceleration:

   $\alpha=(mgl\sin\theta+\tau_{player}+\tau_{disturbance}-c\omega)/I$

8. Use semi-implicit Euler integration:

   $\omega_{new}=\omega+\alpha\Delta t$  
   $\theta_{new}=\theta+\omega_{new}\Delta t$

9. Complete the level when the walker reaches 95% of the 30 m rope span.

### 7.3 Level 3 Result

The supplied result used a 45.05 kg player and a 12 kg pole. The total mass was 57.05 kg, and the sample weight was:

- $W=57.05\times9.81=559.7\,N$

The visible result shows a peak tension of 811 N, an average tilt of 3.39 degrees, 95% crossing, and an elapsed time of 23.8 s. Its raw score was 87/100 with 2 stars.

The score combines distance, stability, tension margin, and completion time:

- Distance: 40 points
- Stability: 25 points
- Tension margin: 20 points
- Time: 15 points

[Figure 4. Insert the Level 3 result-card screenshot here.]

## 8. Scoring and Campaign Results

**File locations:** `js/core/scoring.js`, `js/core/state.js`

Each level starts from a performance score out of 100. Every retry after the first subtracts 5 points. The star thresholds are:

- 90–100: 3 stars
- 70–89: 2 stars
- 50–69: 1 star
- Below 50: retry required

The three-level campaign summary uses the maximum stored score and star count for each level. The maximum campaign totals are 300 points and 9 stars.

### 8.1 Supplied Sample Run

The provided screenshots show:

- Level 1: 100/100, 3 stars
- Level 2: 81/100, 2 stars
- Level 3: 87/100, 2 stars
- Overall: 268/300 points, 7/9 stars

The overall score is calculated as:

$268=100+81+87$

and the overall star count is:

$7=3+2+2$

[Figure 1. Insert the overall campaign-result screenshot here.]

## 9. Testing and Verification

**File locations:** `tests/physics.test.js`, `tools/contrast-check.js`

The physics tests verify unit conversions, BMI, vector addition, displacement magnitude, kinematics, moment of inertia, rope sag, tension formulas, clamp behavior, and relative tolerance. The interface contrast audit verifies foreground and background combinations against WCAG 2.1 AA thresholds.

Automated commands used:

```bash
node --test
node tools/contrast-check.js
```

These checks help verify that calculation functions and core UI colors behave correctly, although they do not replace full browser-based gameplay testing.

## 10. Reflection on Limitations and Possible Improvements

The game successfully demonstrates the main Physics 101 concepts, but several limitations remain. Some calculations simplify real-world behavior: the ruler uses a fixed pixel scale, vehicle motion uses controlled acceleration values, and the tightrope model uses random disturbances and a simplified pendulum model. The canvas graphics are also placeholder-based in many areas, and the Level 3 result currently exposes its internal mini-quiz payload instead of requiring a fully interactive question flow.

Possible improvements include adding a wider range of measurement units, using real acceleration and friction models, improving collision detection, and adding clearer experiment explanations after each answer. The Level 3 balance system could include adjustable pole length and mass, while Level 2 could include a more detailed road map and stronger waypoint feedback. Final art assets could replace the placeholder shapes, and an assessment mode could track quiz attempts and misconceptions more explicitly.

Future work may also add saved-run history, multiple difficulty settings, offline support, sound cues, mobile orientation instructions, and stronger end-to-end browser tests. A formal report export using `tools/build-report.js` could also generate a Word or PDF version from this Markdown document.
