"""Filter short creases from a settled two-pin study, then halve the grid for WebGL."""
from pathlib import Path
import sys
import numpy as np
from scipy.sparse import diags, eye, kron
from scipy.sparse.linalg import spsolve

folder = Path('qa-output') / sys.argv[1]
p = np.load(folder / (sys.argv[2] + '.npy'))
n, m = p.shape[:2]

def penalty(count, extent, scale):
    # Free boundaries. Penalise bending, leaving translation and slope unchanged.
    d = diags([1., -2., 1.], [0, 1, 2], shape=(count-2, count))
    return (d.T @ d) * (scale * (count-1) / extent)**4

K = kron(penalty(n, 5.5, .55), eye(m)) + kron(eye(n), penalty(m, 1.15, .13))
q = p.reshape(-1, 3).copy()
free = np.ones(n*m, bool)
free[[0, -m]] = False
A = (eye(n*m) + K).tocsr()[free]
q[free] = spsolve(A[:, free], q[free] - A[:, ~free] @ q[~free])
q = q.reshape(p.shape)[::2, ::2]
assert np.allclose(q[[0, -1], 0], p[[0, -1], 0])
assert np.all(np.diff(q[:,:,0], axis=0) > 0)
assert np.all(np.diff(q[:,:,2], axis=1) < 0)
for edge in [q[:,0], q[:,-1]]:
    print('drop', edge[[0,-1],2].mean() - edge[:,2].min(), 'low point', edge[:,2].argmin() / (len(q)-1))
np.save(folder / (sys.argv[3] + '.npy'), q)
