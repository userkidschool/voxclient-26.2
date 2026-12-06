"""Tiny reader/writer for the Eaglercraft EPK v2 container used by assets.epk.

An EPK is: a text header, one gzip stream, then the 8 byte trailer b":::YEE:>".
The gzip stream holds records: HEAD, FILE ... and a final END$.
Each FILE record is: b"FILE", name length (1 byte), name, block length (4 bytes, big endian),
block = crc32(data) (4 bytes) + data + b":" , then a b">" separator.
"""
import struct, zlib

TRAILER = b":::YEE:>"


def split(raw):
    g0 = raw.find(b"\x1f\x8b\x08")
    if g0 < 0 or g0 > 400 or raw[-8:] != TRAILER:
        raise ValueError("not an EPK v2 file")
    return raw[:g0], zlib.decompress(raw[g0:len(raw) - 8], 31)


def records(dec):
    """Yield (kind, name, raw_bytes, data_offset_in_raw, data_len). Raw bytes keep the record exactly."""
    p = 0
    n = len(dec)
    while p < n:
        start = p
        tag = bytes(dec[p:p + 4])
        p += 4
        if tag == b"HEAD":
            p += 1 + dec[p]
            p += 4 + struct.unpack(">I", dec[p:p + 4])[0]
            if p < n and dec[p] == 62:
                p += 1
            yield ("HEAD", None, dec[start:p])
        elif tag == b"FILE":
            nl = dec[p]
            name = dec[p + 1:p + 1 + nl].decode("utf8")
            p += 1 + nl
            ln = struct.unpack(">I", dec[p:p + 4])[0]
            p += 4
            blk = dec[p:p + ln]
            p += ln
            if p < n and dec[p] == 62:
                p += 1
            yield ("FILE", name, dec[start:p], blk)
        else:
            yield ("TAIL", None, dec[start:], None)
            return


def file_record(name, data):
    nb = name.encode("utf8")
    blk = struct.pack(">I", zlib.crc32(data) & 0xFFFFFFFF) + data + b":"
    return b"FILE" + bytes([len(nb)]) + nb + struct.pack(">I", len(blk)) + blk + b">"


def replace_files(raw, new_files, level=9):
    """new_files: {name: bytes}. Returns new EPK bytes with those FILE records swapped."""
    head, dec = split(raw)
    out = []
    seen = set()
    for rec in records(dec):
        kind, name = rec[0], rec[1]
        if kind == "FILE" and name in new_files:
            out.append(file_record(name, new_files[name]))
            seen.add(name)
        else:
            out.append(rec[2])
    missing = set(new_files) - seen
    if missing:
        raise ValueError("files not found in EPK: %s" % sorted(missing))
    comp = zlib.compressobj(level, zlib.DEFLATED, 31)
    gz = comp.compress(b"".join(out)) + comp.flush()
    return head + gz + TRAILER


def get_file(raw, name):
    _, dec = split(raw)
    for rec in records(dec):
        if rec[0] == "FILE" and rec[1] == name:
            blk = rec[3]
            assert zlib.crc32(blk[4:-1]) & 0xFFFFFFFF == struct.unpack(">I", blk[:4])[0]
            return blk[4:-1]
    raise KeyError(name)
