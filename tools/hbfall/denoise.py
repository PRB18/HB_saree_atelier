"""Suppress UV gutter specks in the 2K Cycles data bake before packing."""
from pathlib import Path
import os

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, median_filter

root = Path(os.environ['FIG'])
a = np.asarray(Image.open(root/'AO.png').convert('L'), dtype='f')
assert a.shape == (2048, 2048)
# Smart-projected blouse, hand and piping islands occupy the bottom
# 20.5 percent of Bake. Reject isolated dark taps at thin triangle tips.
region = a[round(.792*len(a)):]
median = median_filter(region, 5)
clean = np.maximum(region,median-10)
region[:] = gaussian_filter(clean, .85)
# Retain soft contact shading over the narrow cuff and lining islands.
region[:,:1120] = 255 - 118*np.tanh((255-region[:,:1120])/118)
Image.fromarray(np.rint(a).astype('uint8')).save(root/'CleanAO.png')
