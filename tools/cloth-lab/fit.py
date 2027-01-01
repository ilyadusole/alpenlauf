"""How well clothes can be told from how the skier stands: python3 tools/cloth-lab/fit.py <folder> <name>...   (needs numpy)

Reads what ride.mjs wrote. It learns on four runs and is tried on two others. Errors are in mm: the mean / what 95 of 100 points stay below.
"""
import json
import sys
import numpy as np

EXTRA = 7  # at the end of a pose: the air (3), gusts, the clocks of worn and of hanging clothes, bumps


def lag(F, tau, dt=0.05):
    out, a = F.copy(), 1 - np.exp(-dt / tau)
    for i in range(1, len(F)):
        out[i] = out[i - 1] + (F[i] - out[i - 1]) * a
    return out


def waves(F, hangs):
    """Flutter has a beat of its own, see net.js and hang.js, so its phase is known."""
    clock, gust, hard = F[:, -2 if hangs else -3], np.minimum(5, 11 * F[:, -4]) / 5, np.minimum(1, np.linalg.norm(F[:, -7:-4], axis=1) / 22) ** 1.2
    beats = [(13, gust), (15, hard), (23.5, hard)] if hangs else [(2.6, gust), (6.1, gust), (9, gust), (15, hard), (23.5, hard)]
    return np.array([w * f(b * clock) for b, w in beats for f in (np.sin, np.cos)]).T


def study(folder, name):
    info = json.load(open(f'{folder}/{name}.json'))
    read = lambda part, kind, n: np.fromfile(f'{folder}/{name}.{part}.{kind}', 'f4').astype('f8').reshape(-1, n)
    X, F, Xt, Ft = (read(p, k, info[n]) for p in ('train', 'test') for k, n in (('x', 'values'), ('f', 'pose')))
    moves, middle = X.reshape(len(X), -1, 3).std(0).sum(1) > 0.0004, X.mean(0)

    def error(guess):
        d = np.linalg.norm((Xt - guess).reshape(len(Xt), -1, 3), axis=2)[:, moves] * 1000
        return d.mean(), np.percentile(d, 95)

    say = lambda what, e: print(f'  {what:34s}{e[0]:6.1f} /{e[1]:6.1f}')
    print(f'{name}: {moves.sum()} of {len(moves)} points move')
    say('always the same shape', error(middle[None]))
    V = np.linalg.svd(X - middle, full_matrices=False)[2]
    for k in (16, 64):
        say(f'the best that {k} shapes can do', error(middle + (Xt - middle) @ V[:k].T @ V[:k]))

    def told(A, T, k=16):
        mean, sd = A.mean(0), A.std(0)
        use = sd > 1e-4
        a, t = (np.hstack([np.clip((v[:, use] - mean[use]) / sd[use], -3.5, 3.5), np.ones((len(v), 1))]) for v in (A, T))
        C = (X - middle) @ V[:k].T
        return min(error(middle + t @ np.linalg.solve(a.T @ a + s * len(a) * np.eye(a.shape[1]), a.T @ C) @ V[:k]) for s in (0.01, 0.03, 0.1, 0.3))

    pose, late = lambda F: F[:, :-EXTRA], lambda F: np.hstack([F[:, :-EXTRA], lag(F[:, :-EXTRA], 0.1), lag(F[:, :-EXTRA], 0.3), waves(F, info['hangs'])])
    say('16 shapes, told from the pose', told(pose(F), pose(Ft)))
    say('and from what was, and the flutter', told(late(F), late(Ft)))


for one in sys.argv[2:]:
    study(sys.argv[1], one)
