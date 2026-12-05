jest.mock('../../src/repositories/gameplay.repository');

const { pointsFor, positionOnRing, rankLeaderboard } = require('../../src/services/gameplay.service');

describe('gameplay scoring and board positions', () => {
  const question = { time_limit_sec: 20 };

  test.each([
    [true, 0, 100],
    [true, 10_000, 100],
    [true, 20_000, 100],
    [true, 20_001, 0],
    [false, 100, 0],
    [true, -1, 0],
  ])('pointsFor(correct=%s, elapsed=%i) returns %i', (isCorrect, elapsedMs, expected) => {
    expect(pointsFor(question, isCorrect, elapsedMs)).toBe(expected);
  });

  test.each([
    ['Red', 1, 1],
    ['Green', 1, 8],
    ['Yellow', 1, 15],
    ['Blue', 1, 22],
    ['Red', 27, 27],
    ['Green', 27, 6],
  ])('%s token progress %i occupies ring square %i', (color, progress, square) => {
    expect(positionOnRing(color, progress)).toBe(square);
  });

  test('equal home counts and scores share a competition rank', () => {
    const players = [
      { session_player_id: 1, nickname: 'One', color: 'Red', score: 100, token_1_pos: 28, token_2_pos: 0 },
      { session_player_id: 2, nickname: 'Two', color: 'Green', score: 75, token_1_pos: 27, token_2_pos: 0 },
      { session_player_id: 3, nickname: 'Three', color: 'Yellow', score: 75, token_1_pos: 10, token_2_pos: 0 },
      { session_player_id: 4, nickname: 'Four', color: 'Blue', score: 50, token_1_pos: 0, token_2_pos: 0 },
    ];

    expect(rankLeaderboard(players).map((player) => player.rank)).toEqual([1, 2, 2, 4]);
  });
});
