"""COSMIC cursor-only session. No image buffers are created or requested."""

import os
import socket
import struct

from gi.repository import GLib


def pack(*v):
    return struct.pack(str(len(v)) + "I", *v)


def string(v):
    a = v.encode() + b"\0"
    return pack(len(a)) + a + b"\0" * (-len(a) % 4)


class Pointer:
    def __init__(self, notify):
        self.notify = notify
        self.buf = b""
        self.globals = {}
        self.watch = None
        self.s = socket.socket(socket.AF_UNIX)
        self.s.connect(
            os.path.join(os.environ["XDG_RUNTIME_DIR"], os.environ["WAYLAND_DISPLAY"])
        )
        self.s.setblocking(False)
        self.req(1, 1, 2)
        self.req(1, 0, 3)
        self.watch = GLib.io_add_watch(
            self.s.fileno(),
            GLib.PRIORITY_DEFAULT,
            GLib.IO_IN | GLib.IO_HUP | GLib.IO_ERR,
            self.read,
        )

    def req(self, obj, op, *args):
        data = b"".join(pack(v) if isinstance(v, int) else v for v in args)
        self.s.sendall(pack(obj, (len(data) + 8) << 16 | op) + data)

    def dispatch(self, o, k, d):
        if o == 1 and k == 0:
            raise OSError("Wayland refused cursor session")
        if o == 2 and k == 0:
            name = d[8 : 7 + struct.unpack_from("I", d, 4)[0]].decode()
            self.globals.setdefault(name, struct.unpack_from("I", d)[0])
        if o == 3:
            for idx, name in enumerate(
                [
                    "wl_seat",
                    "wl_output",
                    "ext_output_image_capture_source_manager_v1",
                    "ext_image_copy_capture_manager_v1",
                ],
                4,
            ):
                self.req(2, 0, self.globals[name], string(name), 1, idx)
            self.req(4, 0, 8)
            self.req(6, 0, 9, 5)
            self.req(7, 1, 10, 9, 8)
        if o == 10:
            if k == 1:
                self.notify(None)
            if k == 2:
                self.notify(struct.unpack("ii", d))

    def read(self, fd, condition):
        try:
            chunk = self.s.recv(65536)
            if not chunk:
                raise OSError()
            self.buf += chunk
            while len(self.buf) >= 8:
                o, h = struct.unpack_from("II", self.buf)
                n = h >> 16
                if n < 8:
                    raise ValueError()
                if n > len(self.buf):
                    break
                self.dispatch(o, h & 65535, self.buf[8:n])
                self.buf = self.buf[n:]
            return True
        except BlockingIOError:
            return True
        except (OSError, KeyError, ValueError, struct.error):
            self.watch = None
            self.close()
            print(
                "Cursor session unavailable. Continuing ambient animation.", flush=True
            )
            return False

    def close(self):
        if self.watch:
            GLib.source_remove(self.watch)
        self.watch = None
        self.s.close()
        self.notify(None)
