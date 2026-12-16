import struct, sys
from PIL import Image
data = open(sys.argv[1], 'rb').read()
h = struct.unpack('>25I', data[:100])
(hdr_size, ver, fmt, depth, w, hgt, xoff, byte_order, bmp_unit, bmp_bit_order, bmp_pad,
 bpp, bytes_per_line, vis_class, rmask, gmask, bmask, bits_rgb, cmap_entries, ncolors,
 win_w, win_h, win_x, win_y, bdr) = h
print('xwd', w, hgt, 'depth', depth, 'bpp', bpp, 'bpl', bytes_per_line, 'byte_order', byte_order, 'ncolors', ncolors, file=sys.stderr)
pix = data[hdr_size + ncolors*12:]
img = Image.frombytes('RGBA', (w, hgt), pix[:bytes_per_line*hgt], 'raw', 'BGRA', bytes_per_line)
img.convert('RGB').save(sys.argv[2])
print('wrote', sys.argv[2], file=sys.stderr)
