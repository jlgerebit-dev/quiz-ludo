jest.mock('../../src/repositories/gameplay.repository');

const repository = require('../../src/repositories/gameplay.repository');
const {
  answerCurrentQuestion,
  pointsFor,
  positionOnRing,
  rankLeaderboard,
} = require('../../src/services/gameplay.service');

beforeEach(() => jest.clearAllMocks());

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

  test('refuses an answer from a user without a seat before recording it', async () => {
    const transaction = { LOCK: { UPDATE: 'UPDATE' } };
    repository.transaction.mockImplementation((callback) => callback(transaction));
    repository.findSession.mockResolvedValue({
      session_id: 7,
      status: 'playing',
      current_question_index: 0,
      question_round: 1,
      question_set_id: 2,
    });
    repository.findPlayer.mockResolvedValue(null);

    await expect(answerCurrentQuestion('123456', 99, 10, 0)).rejects.toMatchObject({
      status: 403,
    });
    expect(repository.createAnswer).not.toHaveBeenCalled();
  });
});
