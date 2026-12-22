"""Audio comparisons in the native 32 kHz time base."""
import numpy as np
from pathlib import Path
import subprocess as sp,base64

ffmpeg=Path('out/kart-audio-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe')
def decode(clip):
    result=sp.check_output([ffmpeg,'-hide_banner','-loglevel','error','-i','pipe:0','-ar','32000','-ac','2','-f','s16le','pipe:1'],input=base64.b64decode(clip['data']))
    return np.frombuffer(result,'<i2').reshape(-1,2).mean(axis=1)
def spectrum(a):
    win=np.lib.stride_tricks.sliding_window_view(a,2048)[::512]
    v=abs(np.fft.rfft(win*np.hanning(2048)))[:,8:328].reshape(len(win),80,4).sum(axis=2)
    return v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1)
