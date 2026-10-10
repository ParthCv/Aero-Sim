export interface UnitSystemConfig {
    domainWidthMeters: number;
    gridWidthCells: number;
    obstacleDiameterCells: number;
    safeLatticeVelocity: number;
    minTau: number;
    maxTau: number;
}

export class UnitSystem {
    private dx: number
    private obstacleDiameterCells: number;
    private safeLatticeVelocity: number;

    private minTau: number;
    private maxTau: number;
    
    // real air kinematic viscocity at sea lvl
    private nuPhysical: number = 1.5e-5;

    constructor(config: UnitSystemConfig) {
        this.dx = config.domainWidthMeters / config.gridWidthCells;
        this.obstacleDiameterCells = config.obstacleDiameterCells;
        this.safeLatticeVelocity = config.safeLatticeVelocity;
        this.minTau = config.minTau;
        this.maxTau = config.maxTau;
    }

    setPhysicalViscocity(nuPhysical: number): void {
        this.nuPhysical = nuPhysical;
    }

    get obstacleDiameterMeters(): number {
        return this.obstacleDiameterCells * this.dx;
    }

    reynoldsNumber(realVelocityMs: number): number {
        return (realVelocityMs * this.obstacleDiameterMeters) / this.nuPhysical;
    }    

    solveForTau(realVelocityMs: number): { tau: number; clamped: boolean; reynolds: number } {
        const re = this.reynoldsNumber(realVelocityMs);

        if (re <= 0) {
            return { tau: this.minTau, clamped: false, reynolds: re};
        }

        const numLattice = (this.safeLatticeVelocity * this.obstacleDiameterCells) / re;
        const rawTau = 3.0 * numLattice + 0.5;

        const tau = Math.min(Math.max(rawTau, this.minTau), this.maxTau);
        const clamped = tau !== rawTau;

        return { tau, clamped, reynolds: re };
    }

    private sutherlandViscosity(tempKelvin: number): number {
        const mu0 = 1.716e-5;
        const T0 = 273.15;
        const S = 110.4;
        return mu0 * Math.pow(tempKelvin / T0, 1.5) * (T0 + S) / (tempKelvin + S);
    }

    private standardAtmospherePressure(altitudeMeters: number): number {
        const P0 = 101325;
        return P0 * Math.pow(1 - 2.25577e-5 * altitudeMeters, 5.25588);
    }

    private airDensity(tempKelvin: number, altitudeMeters: number, relativeHumidityPercent: number): number {
        const pressure = this.standardAtmospherePressure(altitudeMeters);

        const R_dry = 287.05;
        const R_vapor = 461.5;

        const tempC = tempKelvin - 273.15;
        const satVaporPressure = 610.78 * Math.exp((17.27 * tempC) / (tempC + 237.3));
        const vaporPressure = (relativeHumidityPercent / 100) * satVaporPressure;
        const dryPressure = pressure - vaporPressure;

        const rhoDry = dryPressure / (R_dry * tempKelvin);
        const rhoVapor = vaporPressure / (R_vapor * tempKelvin);
        return rhoDry + rhoVapor;
    }

    setEnvironment(tempCelsius: number, altitudeMeters: number, relativeHumidityPercent: number): void {
        const tempKelvin = tempCelsius + 273.15;
        const mu = this.sutherlandViscosity(tempKelvin);
        const rho = this.airDensity(tempKelvin, altitudeMeters, relativeHumidityPercent);
        this.setPhysicalViscocity(mu/rho);
    }

    achievedReynolds(tau: number): number {
        const nuLattice = (tau - 0.5) / 3.0;
        if (nuLattice <= 0) return Infinity; // tau at exactly 0.5, undefined/unstable
        return (this.safeLatticeVelocity * this.obstacleDiameterCells) / nuLattice;
    }

    get latticeVelocity(): number {
        return this.safeLatticeVelocity;
    }

    kmhToMs(kmh: number): number {
        return kmh / 3.6;
    }

    msToKmh(ms: number): number {
        return ms * 3.6;
    }
} 