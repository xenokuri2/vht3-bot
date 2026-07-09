// Points a VHT3 earns based on how many rounds the testee took off them
// before the VHT3 closed out the FT4. Testee reaching 4 = testee wins outright = 0 points.
const POINTS_TABLE = { 0: 3, 1: 3, 2: 2, 3: 1, 4: 0 };

/**
 * Parses a score string like "3-4" or "3 - 4" into { testeeRounds, vht3Rounds }.
 * Throws if the format doesn't parse into two valid FT4 numbers.
 */
export function parseScore(input) {
  const match = String(input).trim().match(/^(\d)\s*-\s*(\d)$/);
  if (!match) {
    throw new Error(`Couldn't parse score "${input}". Expected format like "3-4".`);
  }
  const a = parseInt(match[1], 10);
  const b = parseInt(match[2], 10);

  // Whichever side hit 4 is the winner of the FT4; the other side's number is "testee rounds"
  // by convention the testee's number is given first, vht3's second: "testeeRounds-vht3Rounds"
  const testeeRounds = a;
  const vht3Rounds = b;

  if (testeeRounds > 4 || vht3Rounds > 4 || (testeeRounds !== 4 && vht3Rounds !== 4)) {
    throw new Error(`Invalid FT4 score "${input}" — one side must reach exactly 4.`);
  }
  if (testeeRounds === 4 && vht3Rounds === 4) {
    throw new Error(`Invalid score "${input}" — both sides can't reach 4.`);
  }

  return { testeeRounds, vht3Rounds };
}

export function calculatePoints(testeeRounds) {
  if (!(testeeRounds in POINTS_TABLE)) {
    throw new Error(`Invalid testee round count: ${testeeRounds}`);
  }
  return POINTS_TABLE[testeeRounds];
}
