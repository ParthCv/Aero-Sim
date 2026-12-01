# Lattice Boltzmann Method
the **Lattice Boltzmann Method** is a way to simulate fluids like air in this case. Instead of tracking billions of molecules or Navier Stroke equations we use grids to hold cells of fluid particles moving in few fixed directions.
## D2Q9
**D2** = 2 dimensions; **Q9** = 9 discrete directions, 

<div align="center">
	<img src="images/d2q9.jpeg" alt="D2q9">
</div>

- $f_0$: Fluid staying still (velocity $\vec{e}_0 = (0,0)$).
- $f_1, f_2, f_3, f_4$: Fluid moving along the cardinal axes (Right, Up, Left,  Down).   
- $f_5, f_6, f_7, f_8$: Fluid moving along the diagonals (NE, NW, SW, SE).
Each $f_i$ is basically how much mass of that fluid is moving in that direction ($i$).
## Weights
when the fluid sits still, the particles distribute in all 9 directions:
- **Rest ($i=0$):** $w_0 = 4/9$ (most mass stays in place).
- **Cardinals ($i=1..4$):** $w_i = 1/9$ each (equal split across standard directions).
- **Diagonals ($i=5..8$):** $w_i = 1/36$ each (smaller share because moving diagonally covers more distance on the grid).

$$\sum_{i=0}^8 w_i = \frac{4}{9} + 4\left(\frac{1}{9}\right) + 4\left(\frac{1}{36}\right) = 1$$
## Equilibrium Distribution
if we push a fluid at an overall macroscopic density $\rho$ and velocity $v$, $f_i^{eq}$ is the balance of how much fluid should naturally be traveling along each of the 9 directions.

$$f_i^{eq} = w_i \cdot \rho \cdot \left[ 1 + 3(\vec{e}_i \cdot \vec{u}) + \frac{9}{2}(\vec{e}_i \cdot \vec{u})^2 - \frac{3}{2}(\vec{u} \cdot \vec{u}) \right]$$
- **$\vec{e}_i \cdot \vec{u}$ (Directional alignment):** The dot product. If direction $i$ points in the same direction the fluid is moving, this term is positive, allocating more fluid in that direction.
- **$(\vec{e}_i \cdot \vec{u})^2$ (Inertia/Kinetic term):** Accounts for non-linear momentum at higher velocities.
- **$\vec{u} \cdot \vec{u} = u_x^2 + u_y^2$ (Speed correction):** Subtracts kinetic energy so overall mass is preserved regardless of how fast the fluid moves.
## Macroscopic Reconstruction
Once a simulation is running, all 9 $f_i$ values inside a cell change. To convert those 9 numbers back into the fluid properties density and velocity, using simple summations:
### Total density ($\rho$)
$$\rho = \sum_{i=0}^8 f_i = f_0 + f_1 + f_2 + \dots + f_8$$
### Momentum ($\rho \vec{u}$)
$$\rho \vec{u} = \sum_{i=0}^8 f_i \vec{e}_i$$
### Velocity ($\vec{v}$)
$$\vec{u} = \frac{\rho \vec{u}}{\rho}$$
# Collision
With just the LB simulation particles are just stuck, so we need to simulate and add collision to static objects. Collision is where particles bump into each other, exchange momentum, and create fluid behavior like viscosity, drag, and vortices.
## Bhatnagar-Gross-Krook
The **BGK** equation approximation relaxes he current distribution $f_i$ toward its local equilibrium $f_i^{eq}$ 
$$f_i^{\text{new}} = f_i - \frac{1}{\tau} \left( f_i - f_i^{eq} \right) = \left(1 - \frac{1}{\tau}\right) f_i + \frac{1}{\tau} f_i^{eq}$$
In this $(f_i - f_i^{eq})$ is how far off balance the fluid packet is and $\frac{1}{\tau}$ represents how much of that imbalance gets corrected in a single time step.
### Tau ($\tau$)
$\tau$ controls how quickly a cell "forgets" its current state and relaxes into equilibrium.
#### Kinematic viscosity ($\nu$)
$$\nu = \frac{1}{3}\left(\tau - \frac{1}{2}\right)$$
- **$\tau \to 0.5$ ($\nu \to 0$):** Very low viscosity (water, air). The fluid forms sharp, swirling eddies and turbulent vortex streets, but becomes numerically fragile (can blow up to `NaN` if velocity gets too high).
- 
- **$\tau \approx 0.6 - 1.0$:** Moderate viscosity (oil). Smooth, stable, and visually responsive.    
- **$\tau > 1.5$:** High viscosity (honey, molasses). Heavy damping that quickly smooths out disturbances.
# Streaming
Streaming step turns static equilibrium grid into an active time-stepping simulation. In real physics, fluid packets travel forward. So we have to figure out at the pixel "which neighbor sent fluid in direction $\vec{e}_i$ that arrives at my cell right now?",  the fluid arriving at cell $\vec{x}$ in direction $\vec{e}_i$ had to come from the upstream neighbor at $\vec{x} - \vec{e}_i$ .
$$f_i^{\text{streamed}}(\vec{x}) = f_i^{\text{post-collision}}(\vec{x} - \vec{e}_i)$$
## Grid Offsets to UV Space
UV coordinates run form `0.0` to `1.0` , so shifting UVs by 1 cell means shifting by1 texel.
$$\text{texelSize} = \left( \frac{1}{\text{width}}, \frac{1}{\text{height}} \right)$$
To pull direction $\vec{e}_i = (e_x, e_y)$, sample the texture at:

$$\text{UV}_{\text{sample}} = \text{vUv} - \vec{e}_i \cdot \text{texelSize}$$

- **Direction $f_1$ ($+x$, moving Right):** Pull from Left $\rightarrow$ `vUv - vec2(1.0, 0.0) * texelSize`
- **Direction $f_3$ ($-x$, moving Left):** Pull from Right $\rightarrow$ `vUv - vec2(-1.0, 0.0) * texelSize
- **Direction $f_2$ ($+y$, moving Up):** Pull from Down $\rightarrow$ `vUv - vec2(0.0, 1.0) * texelSize`
- **Direction $f_5$ ($+x, +y$, moving NE):** Pull from SW $\rightarrow$ `vUv - vec2(1.0, 1.0) * texelSize`
# Bounce-Back
Right now we have initialized all cells with uniform density $\rho=1.0$ and uniform velocity $\vec{u}=(0.1, 0)$. We need to add an **obstacle mask with bounce-back boundary condition**.
## Momentum Inversion
In real fluid dynamics, when viscous fluid contacts a solid wall, molecular collisions reflect incoming particles directly backward.

In LBM, each discrete direction vector $\vec{e}_i$ has an exact opposite vector.

$$\vec{e}_{\bar{i}} = -\vec{e}_i$$

- If fluid leaves a fluid cell travelling toward a wall along direction $\vec{e}_i$, it hits the boundary halfway to the solid node and reflects directly back along direction $\vec{e}_{\bar{i}}$ into the same fluid cell.
- Because the outgoing momentum $+\vec{e}_i$ and incoming reflected momentum $-\vec{e}_i$ cancel out, the net velocity at the boundary interface averages exactly to zero:

$$\vec{u}_{\text{wall}} = \frac{1}{2}(\vec{u}_{\text{incident}} + \vec{u}_{\text{reflected}}) = \mathbf{0}$$
## Obstacle Mask
Let $M(\vec{x})$ be an obstacle mask defined across the grid:

$$M(\vec{x}) = \begin{cases} 1.0 & \text{if cell } \vec{x} \text{ is a solid obstacle / wall} \\ 0.0 & \text{if cell } \vec{x} \text{ is fluid} \end{cases}$$

When computing the incoming distribution $f_i^{\text{new}}(\vec{x})$ at the current cell $\vec{x}$:
1. Check the upstream neighbor cell $\vec{x}_{\text{upstream}} = \vec{x} - \vec{e}_i$.
2. **If upstream is FLUID ($M(\vec{x} - \vec{e}_i) == 0.0$):**
    Pull normally from the neighbor's post-collision state in the same direction:
    $$f_i^{\text{new}}(\vec{x}) = f_i^{\text{post-coll}}(\vec{x} - \vec{e}_i)$$
3. **If upstream is SOLID ($M(\vec{x} - \vec{e}_i) == 1.0$):**
    Do not read from the solid cell. Instead, take your **own cell's** post-collision distribution in the **opposite direction** $\bar{i}$:
    $$f_i^{\text{new}}(\vec{x}) = f_{\bar{i}}^{\text{post-coll}}(\vec{x})$$

$$\boxed{f_i^{\text{new}}(\vec{x}) = \left[ 1 - M(\vec{x} - \vec{e}_i) \right] \cdot f_i^{\text{post-coll}}(\vec{x} - \vec{e}_i) + M(\vec{x} - \vec{e}_i) \cdot f_{\bar{i}}^{\text{post-coll}}(\vec{x})}$$
# Result: Phase 1

<div align="center">
	<img src="images/phase_1.png" alt="D2q9">
</div>

Right now there is no outlet for the fluid to escape, or an inlet. That is the next step.
# Boundary Conditions
Right now there is no outlet for the fluid to escape, or an inlet. That is the next step. When you stream distributions across the grid, fluid packets move one step along their lattice vectors $\vec{e}_i$:

$$f_i(\vec{x}, t+\Delta t) = f_i^*(\vec{x} - \vec{e}_i, t)$$

At any boundary, this equation breaks down because the upstream coordinate $\vec{x} - \vec{e}_i$ lies outside the simulation domain, and because macroscopic density and velocity depend on having all 9 directions:

$$\rho = \sum_{i=0}^{8} f_i, \qquad \rho \vec{u} = \sum_{i=0}^{8} f_i \vec{e}_i$$

The boundary condition must construct the missing distributions ($f_1$, $f_5$, $f_8$) so that the resulting macroscopic velocity matches the desired inlet speed $\vec{u}_{inlet}$.
## Inlet Theory
There are two ways to reconstruct the missing inlet distributions.
### Equilibrium Dirichlet Condition
The direct approach assumes that because the inlet is infinitely far upstream from disturbances, the incoming state at $x = 0$ is in pure equilibrium at density $\rho_0 = 1.0$ and velocity $\vec{u}_{\text{inlet}} = (u_0, 0)$:

$$f_i(0, y) = f_i^{\text{eq}}(\rho = 1.0, \, \vec{u} = \vec{u}_{\text{inlet}})$$
## Outlet Theory
At the right boundary ($x = W - 1$), fluid packets moving leftward ($f_3, f_6, f_7$) are missing because they would have to come from $x \ge W$. If we simply leave them empty or bounce them back, create a solid wall that reflects pressure waves back into the domain, destroying the wake patterns.

To let vortices leave the simulation without artificial reflections, the boundary should satisfy a continuous Sommerfeld radiation (or convective) condition:

$$\frac{\partial f_i}{\partial t} + U_{\text{conv}} \frac{\partial f_i}{\partial x} = 0$$

where $U_{\text{conv}}$ is the speed at which structures move downstream. Though for very fast speed changes the acoustic collisions.

To fix that we have to do two thing add Sponge Layers to absorb these sudden fast waves of air or ramp the inlet velocity with a target velocity to hit. And the end result look like this.

<div align="center">
	<img src="images/phase_2.png" alt="D2q9">
</div>
# Real-world Units
Now we need to bridge the non-dimensional discrete Lattice Boltzmann equation to real-world physics. To do this we need dimensional mapping via **Buckingham theorem** and and hydrodynamic similarity. This is apparently common practice in LBM based CDFs
## Physical Length
We need to chose the physical length, but this is a free choice, we can define the real-world size `dx`. So lets say for our 512-cell-wide domain spans 2 meters in the wind tunnel `dx` comes out to be.
$$ dx = \frac{(\text{real width in meters})}{(\text{grid width in cells})} = \frac{2.0}{512} = 0.00390625 \text{ m/cells}$$
This number now is the anchor for all length based conversion including how big our car will be.
## Kinematic Viscosity
This is the property of the air itself, not something chosen. It is a physical constant that does vary with the temperature (humidity/altitude). At sea level and room temperature:
$$v_{physical} = 1.5 \times 10^{-5}\text{ m}^2/\text{s}$$
We are already using tau ($\tau$) as 0.55 for numerical stability. And this isn't just a stability knob, it directly determines how much of our viscosity is simulated (in lattice units).
$$v_\text{lattice} = \frac{(\tau - 0.5)}{3}$$
for $\tau$ = 0.55: $v_\text{lattice}$ = 0.0167 lattice units sq.
## Derive $dt$, the real seconds to one lattice timestep
Now $dt$ isn't a choice, its forced by our lattice viscosity to represent the same physical process as the air's viscosity.
$$v_\text{physical} = v_\text{lattice} \times (\frac{dx^3}{dt}) $$
We can rearrange this to solve for $dt$
$$dt = v_\text{lattice} \times \frac{dx^2}{v_\text{physical}}$$
$$dt = 0.0167 \times \frac{(0.00390625)^2}{0.000015} = 0.017$$

meaning each physics substep we run represents about 17 milliseconds of real time.
## Convert velocity in all directions
With $dx$ and $dt$ fixed, velocity conversion is just a units ratio:
$$u_\text{physical}\text{ (m/s)} = U_\text{lattice} \times (\frac{dx}{dt})$$
$$u_\text{lattice} = U_\text{physical} \times (\frac{dt}{dx})$$
So for simulating 250km/h (69.4m/s), it would look like so:
$$u_\text{lattice} = 69.4 \times (\frac{0.017}{0.00390625}) \approx 302$$
Now this values is way past our 0.1-0.3 range, this tell us that our current $dx$ (2m domain over 512 cells) is too coarse relative to our $\tau$ to simulate F1 speeds right now. 

So... either need a much larger τ (more numerical viscosity, less accurate turbulence), a finer `dx` (more cells, more compute), or accept that sim intentionally runs at a "scaled-down" effective speed for visualization purposes while still being internally self-consistent.
## Reynolds number
The mismatch we have above with our speeds is survivable but the aerodynamic behavior like separation, vortex shedding, drag coefficient is governed by Reynolds number.
$$ Re = u \times \frac{L}{v}$$
$L$ here is the characteristic length. If we cant match the velocity to real world speeds at least we can get physically meaning full shapes of flow by matching the Ryenolds number between lattice and reality by adjusting `τ` (hence `ν_lattice`) and/or `dx` so that `Re_lattice ≈ Re_physical`
# Temperature, Humidity and Altitude
Real air's viscosity changes with temperature, altitude and humidity, because those all change the air's density.
## Piece 1 - Sutherland's law
Viscosity in gas comes from molecules colliding with each other and transferring momentum. Hotter gas molecules collide more, since molecules have more kinetic energy and collide more vigorously and transfer momentum more efficiently. So viscosity increases as the temperature increases. While for liquids they are initially packed tightly, when heated they gain kinetic energy and easily break away, lowering the viscosity. Thus heating liquids makes them less viscous. This is what the Sutherland's law states.
$$\mu(T) = \mu_0 \times (\frac{T}{T_0})^{1.5} \times \frac{(T_0 + S)}{(T + S)}$$
Here $\mu_0$ and $T_0$ are the reference point, aka sea-level standard conditions, and $S$ is the Sutherland's constant - `110.4`K for air. This constant basically accounts for how intermolecular forces deviates form the simplest kinetic theory prediction. 
## Piece 2 - Atmosphere and Pressure
This is how air is affected under gravity, the air near the ground is compressed by the weight of all the air that is above it (pressure drop as we go higher up). 
$$ P = P_0 \times (1 - 2.25577\times10^{-5} \times h)^{5.25588}$$
This is the exact formula for the pressure at the height. Again just a standard widely used aviation formula.
## Piece 3 - Ideal gas law
We know pressure and temperature, density can just come from the ideal gas law from high school.
$$\rho = \frac{P}{(R \times T)}$$
Now humidity, humid air feels "heavy" but in fact moist air is lighter than air at the same temperature and pressure. So since moist air is mix of both dry air and water vapor we have to calculate their weights separately. And to get the amount of water vapor  estimation we can use the Tetens formula and combine that withe the dry air.

So putting it all together we get:
$$ v_{physical} = \frac{\mu(T)}{\rho(T, altitude, humidity)}$$
# Force Integration
In our LBM, our existing setup already checks for a bounce-back next to a solid cell block. This reflection is exactly where the momentum gets transferred to the solid cell, and the amount transferred for each direction is:
$$\Delta p_i = 2 \times f_i \times e_i$$
$f_i$ is the population value doing the reflecting and $e_i$ is that directions unit vector. Sum this over all 8 directions. 