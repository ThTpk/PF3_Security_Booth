"""ใส่เลขเวอร์ชัน (จากเนื้อไฟล์) ให้ CSS/JS ใน index.html — รันก่อน commit ทุกครั้งที่แก้ไฟล์เหล่านี้"""
import hashlib, pathlib, re
root = pathlib.Path(__file__).parent
files = [root / 'style.css', *sorted((root / 'js').glob('*.js'))]
v = hashlib.sha256(b''.join(f.read_bytes().replace(b'\r\n', b'\n') for f in files)).hexdigest()[:8]
page = root / 'index.html'
html = page.read_text(encoding='utf-8')
mods = ',\n'.join(f'  "./js/{f.name}":"./js/{f.name}?v={v}"' for f in files[1:] if f.name != 'main.js')
html, a = re.subn(r'<script type="importmap">.*?</script>', lambda _: '<script type="importmap">{"imports":{\n  "three":"./vendor/three.module.min.js",\n' + mods + '\n}}</script>', html, flags=re.S)
html, b = re.subn(r'(style\.css|js/main\.js)(\?v=\w+)?"(?=[> ])', rf'\1?v={v}"', html)
assert (a, b) == (1, 2), (a, b)
page.write_text(html, encoding='utf-8', newline='\n')
print(v)
