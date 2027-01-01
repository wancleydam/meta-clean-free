# Meta Clean Free v1.0.0
# SPDX-License-Identifier: GPL-3.0-or-later
"""Cria arquivos sintéticos com marcas de autoria e confere as cópias com leitores independentes.

Uso: fixtures.py generate PASTA | fixtures.py verify PASTA PASTA_LIMPA
Requer ffmpeg e, na conferência, EXIFTOOL_PATH.
"""
import io
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import zipfile
import zlib
from pathlib import Path

import pillow_heif
import pymupdf
import pypdf
from docx import Document
from docx.shared import Inches
from odf import dc, draw, meta, office, table, text
from odf.opendocument import (OpenDocumentPresentation, OpenDocumentSpreadsheet, OpenDocumentText,
                              load)
from openpyxl import Workbook, load_workbook
from openpyxl.comments import Comment
from openpyxl.drawing.image import Image as SheetImage
from PIL import Image, ImageCms, ImageOps, ImageSequence, PngImagePlugin, TiffImagePlugin
from pptx import Presentation

pillow_heif.register_heif_opener()
sys.stdout.reconfigure(encoding='utf-8')
SECRET = 'SEGREDO7788'
VISIBLE = 'VISIVEL5521'
FFMPEG = os.environ.get('FFMPEG') or shutil.which('ffmpeg')
FFPROBE = os.environ.get('FFPROBE') or shutil.which('ffprobe')
XMP = f'''<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF
xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/"
xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmp:CreatorTool="{SECRET}"><dc:creator><rdf:Seq><rdf:li>{SECRET}</rdf:li>
</rdf:Seq></dc:creator></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>'''.encode()


def noise(size=(160, 96), mode='RGB'):
    im = Image.effect_noise(size, 80).convert('RGB')
    im.paste((250, 30, 30), (0, 0, 24, 12))  # canto vermelho: revela erro de rotação
    im.paste((30, 60, 250), (size[0] - 20, size[1] - 10, size[0], size[1]))
    return im.convert(mode)


def exif(orientation=None):
    e = Image.Exif()
    e[271], e[272], e[305], e[306], e[315] = SECRET, SECRET + 'M', SECRET, '2026:01:02 03:04:05', SECRET
    if orientation:
        e[274] = orientation
    e.get_ifd(0x8769).update({36867: '2026:01:02 03:04:05', 37510: b'ASCII\0\0\0' + SECRET.encode(), 42033: SECRET})
    e.get_ifd(0x8825).update({1: 'S', 2: (25.0, 25.0, 41.0), 3: 'W', 4: (49.0, 16.0, 23.0)})
    return e


def generate_images(d):
    im, e = noise(), exif()
    icc = ImageCms.ImageCmsProfile(ImageCms.createProfile('sRGB')).tobytes()
    im.save(d/'base.jpg', exif=e, xmp=XMP, icc_profile=icc, comment=SECRET, dpi=(300, 300), quality=92)
    for n in range(1, 9):
        im.save(d/f'giro{n}.jpg', exif=exif(n))
        im.save(d/f'giro{n}.webp', exif=exif(n), xmp=XMP)
        im.save(d/f'giro{n}.png', exif=exif(n))
    im.save(d/'progressivo.jpeg', exif=e, progressive=True)
    im.convert('CMYK').save(d/'cmyk.jpg', exif=e)
    im.convert('L').save(d/'cinza.jpg', exif=e)
    im.save(d/'multi.jpg', format='MPO', save_all=True, append_images=[im.rotate(180)], exif=e)
    data = (d/'base.jpg').read_bytes()
    (d/'sobra.jpg').write_bytes(data + b'SEFT' + SECRET.encode() * 50)
    (d/'semfim.jpg').write_bytes(data[:-2])
    (d/'webp-com-nome.jpg').write_bytes((d/'giro1.webp').read_bytes())
    app11 = b'JP\0\1\0\0\0\1\0\0\0\x40jumb' + SECRET.encode()
    (d/'c2pa.jpg').write_bytes(data[:2] + b'\xff\xeb' + struct.pack('>H', len(app11) + 2) + app11 + data[2:])

    info = PngImagePlugin.PngInfo()
    for key in ('Author', 'Software', 'Creation Time', 'parameters'):
        info.add_text(key, SECRET)
    info.add_itxt('XML:com.adobe.xmp', XMP.decode(), zip=True)
    for name, mode in [('rgb', 'RGB'), ('rgba', 'RGBA'), ('paleta', 'P'), ('cinza16', 'I;16'), ('um-bit', '1')]:
        im.convert(mode if mode != 'I;16' else 'I').convert(mode).save(d/f'{name}.png', pnginfo=info, dpi=(144, 144), icc_profile=icc)
    frames = [im.convert('RGBA').rotate(a) for a in (90, 180)]
    im.convert('RGBA').save(d/'anim.png', save_all=True, append_images=frames, duration=120, loop=0, pnginfo=info)
    im.save(d/'perda.webp', exif=e, xmp=XMP, icc_profile=icc)
    im.convert('RGBA').save(d/'sem-perda.webp', lossless=True, exif=e, xmp=XMP)
    im.convert('RGBA').save(d/'anim.webp', save_all=True, append_images=frames, duration=90, loop=0, exif=e, xmp=XMP)
    im.save(d/'simples.webp')
    im.save(d/'fixo.gif', comment=SECRET.encode())
    im.convert('P').save(d/'anim.gif', save_all=True, append_images=[f.convert('P') for f in frames], duration=70, loop=0, comment=SECRET.encode())
    for mode in ('1', 'L', 'P', 'RGB', 'RGBA'):
        im.convert(mode).save(d/f'bmp-{mode}.bmp')
    raw = (d/'bmp-RGB.bmp').read_bytes()
    (d/'bmp-sobra.bmp').write_bytes(raw + SECRET.encode())

    tags = TiffImagePlugin.ImageFileDirectory_v2()
    for tag in (270, 271, 272, 305, 315, 33432):
        tags[tag] = SECRET
    for name, kw in {
        'puro': {}, 'lzw': dict(compression='tiff_lzw'), 'zip': dict(compression='tiff_adobe_deflate'),
        'jpeg': dict(compression='jpeg'), 'packbits': dict(compression='packbits'), 'grande': dict(big_tiff=True),
    }.items():
        im.save(d/f'{name}.tif', tiffinfo=tags, icc_profile=icc, dpi=(300, 300), exif=None, xmp=XMP, **kw)
    im.convert('1').save(d/'fax4.tiff', tiffinfo=tags, compression='group4')
    im.convert('1').save(d/'fax3.tiff', tiffinfo=tags, compression='group3')
    im.convert('CMYK').save(d/'cmyk.tiff', tiffinfo=tags)
    im.save(d/'paginas.tiff', save_all=True, append_images=frames, tiffinfo=tags)
    im.save(d/'gps.tif', exif=exif(6))

    im.save(d/'foto.avif', exif=e, xmp=XMP, icc_profile=icc)
    im.convert('RGBA').save(d/'alfa.avif', exif=e, xmp=XMP)
    im.save(d/'foto.heic', format='HEIF', exif=e, xmp=XMP, icc_profile=icc)
    im.save(d/'foto.heif', format='HEIF', exif=e)
    im.save(d/'varias.heic', format='HEIF', save_all=True, append_images=[im.rotate(180)], exif=e, xmp=XMP)


def ff(*args):
    subprocess.run([FFMPEG, '-v', 'error', '-y', *map(str, args)], check=True)


def rename_box(path, out, handler, entry, sample=None):
    """Transforma a trilha de legenda em telemetria, como fazem câmeras de ação."""
    data = bytearray(path.read_bytes())
    for old, new in ((b'sbtl', handler), (b'tx3g', entry)):
        p = data.rfind(old)
        assert p > 0, old
        data[p:p + 4] = new
    out.write_bytes(data)


def generate_media(d):
    picture = d/'capa.png'
    noise((64, 64)).save(picture)
    video = ['-f', 'lavfi', '-i', 'testsrc2=s=160x96:r=15:d=2', '-f', 'lavfi', '-i', 'sine=f=440:d=2']
    tags = ['-metadata', f'title={SECRET}', '-metadata', f'artist={SECRET}', '-metadata', f'comment={SECRET}',
            '-metadata', 'creation_time=2026-01-02T03:04:05Z', '-metadata', 'location=-25.4284-049.2733/',
            '-metadata', f'make={SECRET}', '-metadata', f'model={SECRET}', '-metadata:s:v', f'handler_name={SECRET}',
            '-metadata:s:a', f'handler_name={SECRET}']
    h264 = ['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest']
    ff(*video, *h264, *tags, d/'video.mp4')
    ff(*video, *h264, *tags, '-movflags', '+faststart', d/'rapido.mp4')
    ff(*video, *h264, *tags, '-movflags', '+use_metadata_tags', d/'chaves.mov')
    ff(*video, *h264, *tags, '-timecode', '01:02:03:04', d/'timecode.mov')
    ff(*video, *h264, *tags, '-movflags', 'frag_keyframe+empty_moov', d/'fragmentado.mp4')
    ff(*video, '-c:v', 'libx265', '-preset', 'ultrafast', '-tag:v', 'hvc1', '-x265-params', 'log-level=none', '-pix_fmt', 'yuv420p', '-c:a', 'aac', *tags, '-f', 'mp4', d/'hevc.m4v')
    srt = d/'l.srt'
    srt.write_text(f'1\n00:00:00,000 --> 00:00:01,000\nGPS falhou, disse Ana {VISIBLE}\n\n2\n00:00:01,000 --> 00:00:02,000\nFim\n', 'utf-8')
    ff(*video, '-i', srt, *h264, '-c:s', 'mov_text', *tags, d/'legenda.mp4')
    srt.write_text('1\n00:00:00,000 --> 00:00:01,000\nGPS(-49.27331,-25.42844,19) ' + SECRET + '\n\n2\n00:00:01,000 --> 00:00:02,000\nGPS(-49.27332,-25.42845,19)\n', 'utf-8')
    ff(*video, '-i', srt, *h264, '-c:s', 'mov_text', d/'drone.mp4')
    rename_box(d/'drone.mp4', d/'telemetria.mp4', b'meta', b'gpmd')
    srt.unlink()
    data = (d/'video.mp4').read_bytes()
    uuid = bytes.fromhex('be7acfcb97a942e89c71999491e3afac') + XMP
    (d/'xmp-uuid.mp4').write_bytes(data + struct.pack('>I', len(uuid) + 8) + b'uuid' + uuid)
    (d/'sobra.mp4').write_bytes(data + b'\x89\x01' + SECRET.encode() * 40)
    audio = ['-f', 'lavfi', '-i', 'sine=f=440:d=2', '-i', picture, '-map', '0', '-map', '1', '-disposition:v', 'attached_pic']
    text_tags = ['-metadata', f'title={SECRET}', '-metadata', f'artist={SECRET}', '-metadata', f'album={SECRET}', '-metadata', 'date=2026', '-metadata', f'comment={SECRET}']
    ff(*audio, '-c:a', 'aac', '-c:v', 'copy', *text_tags, d/'musica.m4a')
    ff(*audio, '-c:a', 'libmp3lame', '-b:a', '128k', '-c:v', 'copy', '-id3v2_version', '3', '-write_id3v1', '1', *text_tags, d/'cbr.mp3')
    ff('-f', 'lavfi', '-i', 'sine=f=440:d=2', '-c:a', 'libmp3lame', '-q:a', '4', *text_tags, d/'vbr.mp3')
    ff('-f', 'lavfi', '-i', 'sine=f=440:d=2', '-c:a', 'libmp3lame', '-write_apetag', '1', *text_tags, d/'ape.mp3')
    picture.unlink()


def generate_documents(d):
    photo = io.BytesIO()
    noise().save(photo, 'JPEG', exif=exif(6))
    photo_path = d/'IMG_SEGREDO7788.jpg'
    photo_path.write_bytes(photo.getvalue())

    word = Document()
    p = word.core_properties
    p.author = p.last_modified_by = p.title = p.comments = p.keywords = SECRET
    word.add_heading('Título ' + VISIBLE)
    para = word.add_paragraph('Texto & <sinais> "aspas" ação ' + VISIBLE)
    word.add_picture(str(photo_path), width=Inches(2))
    word.add_comment(para.runs, text='Comentário ' + VISIBLE, author=SECRET, initials='SG')
    ins = para._p.makeelement('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}ins', {
        '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}id': '9',
        '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}author': SECRET,
        '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}date': '2026-01-02T03:04:05Z'})
    ins.append(para.add_run(' inserido ' + VISIBLE)._r)
    para._p.append(ins)
    word.save(d/'texto.docx')
    with zipfile.ZipFile(d/'texto.docx') as src, zipfile.ZipFile(d/'sharepoint.docx', 'w', zipfile.ZIP_DEFLATED) as dst:
        for i in src.infolist():
            if i.filename.startswith('customXml/'):
                continue
            data = src.read(i)
            if i.filename == 'word/_rels/document.xml.rels':
                data = data.replace(b'</Relationships>', b'<Relationship Id="rIdX" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXml" Target="../customXml/item1.xml"/></Relationships>')
            if i.filename == 'word/settings.xml':
                data = re.sub(rb'(<w:settings[^>]*>)', rb'\1<w:attachedTemplate r:id="rId1" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><w:rsids><w:rsidRoot w:val="00AB12CD"/><w:rsid w:val="00AB12CD"/></w:rsids>', data, count=1)
            dst.writestr(i.filename, data)
        dst.writestr('word/_rels/settings.xml.rels', f'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/attachedTemplate" Target="file:///C:/Users/{SECRET}/Normal.dotm" TargetMode="External"/></Relationships>')
        dst.writestr('customXml/item1.xml', f'<p:properties xmlns:p="http://schemas.microsoft.com/office/2006/metadata/properties"><DisplayName>{SECRET}</DisplayName></p:properties>')
        dst.writestr('customXml/itemProps1.xml', '<ds:datastoreItem ds:itemID="{A}" xmlns:ds="http://schemas.openxmlformats.org/officeDocument/2006/customXml"/>')
        dst.writestr('customXml/_rels/item1.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXmlProps" Target="itemProps1.xml"/></Relationships>')

    with zipfile.ZipFile(d/'texto.docx') as src, zipfile.ZipFile(d/'utf16.docx', 'w', zipfile.ZIP_DEFLATED) as dst:
        for i in src.infolist():
            data = src.read(i)
            if i.filename in ('word/document.xml', 'word/comments.xml'):
                data = re.sub(r'encoding=.UTF-8.', "encoding='UTF-16'", data.decode('utf-8'), count=1, flags=re.I).encode('utf-16')
            dst.writestr(i.filename, data)

    book = Workbook()
    book.properties.creator = book.properties.lastModifiedBy = SECRET
    sheet = book.active
    sheet['A1'], sheet['B2'], sheet['C3'] = VISIBLE, 42, '=B2*2'
    sheet['A1'].comment = Comment(f'{SECRET}:\nnota {VISIBLE}', SECRET)
    sheet.add_image(SheetImage(str(photo_path)), 'E5')
    book.save(d/'planilha.xlsx')

    slides = Presentation()
    slides.core_properties.author = SECRET
    slide = slides.slides.add_slide(slides.slide_layouts[5])
    slide.shapes.title.text = VISIBLE
    slide.shapes.add_picture(str(photo_path), 0, 0)
    slide.notes_slide.notes_text_frame.text = 'Nota ' + VISIBLE
    embedded = d/'planilha.xlsx'
    from pptx.util import Inches as In
    slide.shapes.add_ole_object(str(embedded), 'Excel.Sheet.12', In(1), In(3), In(2), In(1))
    slides.save(d/'slides.pptx')

    for ext, kind in [('odt', OpenDocumentText), ('ods', OpenDocumentSpreadsheet), ('odp', OpenDocumentPresentation)]:
        doc = kind()
        doc.meta.addElement(meta.InitialCreator(text=SECRET))
        doc.meta.addElement(dc.Creator(text=SECRET))
        if ext == 'odt':
            para = text.P(text='Ação ' + VISIBLE)
            note = office.Annotation()
            note.addElement(dc.Creator(text=SECRET))
            note.addElement(dc.Date(text='2026-01-02T03:04:05'))
            note.addElement(text.P(text='nota ' + VISIBLE))
            para.addElement(note)
            frame = draw.Frame(width='4cm', height='3cm', anchortype='as-char')
            frame.addElement(draw.Image(href=doc.addPicture(str(photo_path))))
            para.addElement(frame)
            doc.text.addElement(para)
        if ext == 'ods':
            sheet = table.Table(name=VISIBLE)
            row, cell = table.TableRow(), table.TableCell(valuetype='string')
            cell.addElement(text.P(text=VISIBLE))
            row.addElement(cell)
            sheet.addElement(row)
            doc.spreadsheet.addElement(sheet)
        if ext == 'odp':
            doc.presentation.addElement(draw.Page(name=VISIBLE, masterpagename='Standard'))
        doc.save(str(d/('aberto.' + ext)))
    photo_path.unlink()
    return photo.getvalue()


def generate_pdf(d, photo):
    def build():
        doc = pymupdf.open()
        for n in range(3):
            page = doc.new_page()
            page.insert_text((72, 100), f'Página {n + 1} {VISIBLE}')
            page.draw_rect((100, 300, 200, 400), color=(1, 0, 0), fill=(0, .5, 1))
            page.insert_image((250, 100, 450, 250), stream=photo)
        note = doc[0].add_text_annot((60, 60), 'conteúdo ' + VISIBLE)
        note.set_info(title=SECRET)
        note.update()
        box = pymupdf.Widget()
        box.field_name, box.field_type, box.rect, box.field_value = 'campo_nome', pymupdf.PDF_WIDGET_TYPE_TEXT, pymupdf.Rect(72, 500, 300, 520), VISIBLE
        doc[0].add_widget(box)
        doc.set_toc([[1, 'Capítulo ' + VISIBLE, 1], [2, 'Seção', 2]])
        doc.set_metadata({'author': SECRET, 'title': SECRET, 'creator': SECRET, 'producer': SECRET})
        doc.set_xml_metadata(XMP.decode())
        return doc
    build().save(d/'classico.pdf')
    build().save(d/'fluxos.pdf', use_objstms=1, deflate=True, garbage=3)
    # Atualização incremental: a revisão antiga fica no arquivo e não pode ir para a cópia.
    build().save(d/'revisado.pdf')
    doc = pymupdf.open(d/'revisado.pdf')
    doc[1].insert_text((72, 200), 'novo ' + VISIBLE)
    doc.set_metadata({'author': SECRET + 'B'})
    doc.saveIncr()
    doc.close()
    build().save(d/'com-senha.pdf', encryption=pymupdf.PDF_ENCRYPT_AES_256, owner_pw='dono', user_pw='abrir')
    doc = build()
    doc.embfile_add('anexo.txt', b'conteudo do anexo', desc='anexo')
    doc.save(d/'anexo.pdf')
    data = (d/'classico.pdf').read_bytes()
    (d/'lixo-antes.pdf').write_bytes(b'\r\nHTTP lixo\r\n' + data)
    (d/'indice-errado.pdf').write_bytes(re.sub(rb'startxref\s+\d+', b'startxref\n12345', data))
    (d/'sem-indice.pdf').write_bytes(data[:data.rfind(b'xref\n0')] if b'xref\n0' in data else data[:data.rfind(b'startxref')])
    broken = (d/'fluxos.pdf').read_bytes()
    (d/'fluxos-sem-indice.pdf').write_bytes(broken[:broken.rfind(b'startxref')] + b'startxref\n7\n%%EOF\n')
    # Reescrita por outra biblioteca, com estrutura diferente.
    writer = pypdf.PdfWriter(clone_from=str(d/'classico.pdf'))
    writer.add_metadata({'/Author': SECRET, '/Custom': SECRET})
    writer.write(d/'outra-lib.pdf')
    from reportlab.pdfgen import canvas
    c = canvas.Canvas(str(d/'relatorio.pdf'), pageCompression=1)
    c.setAuthor(SECRET)
    c.setTitle(SECRET)
    for n in range(40):
        c.drawString(72, 700, f'Linha {n} {VISIBLE}')
        c.showPage()
    c.save()
    # Este gerador escreve a foto como texto (ASCII85), com o EXIF inteiro dentro.
    c = canvas.Canvas(str(d/'foto-em-texto.pdf'))
    c.drawImage(str(d/'base.jpg'), 50, 500, 300, 180)
    c.drawString(72, 700, VISIBLE)
    c.showPage()
    c.save()
    # Foto dentro de duas camadas, com parâmetros para cada uma.
    name = pypdf.generic.NameObject
    layered = pypdf.PdfWriter(clone_from=str(d/'foto-em-texto.pdf'))
    for item in layered._objects:
        item = item.get_object()
        if isinstance(item, pypdf.generic.StreamObject) and item.get('/Subtype') == '/Image':
            item._data = zlib.compress((d/'base.jpg').read_bytes()).hex().encode() + b'>'
            item[name('/Filter')] = pypdf.generic.ArrayObject([name('/ASCIIHexDecode'), name('/FlateDecode'), name('/DCTDecode')])
            item[name('/DecodeParms')] = pypdf.generic.ArrayObject([pypdf.generic.NullObject(), pypdf.generic.NullObject(), pypdf.generic.NullObject()])
    layered.write(d/'foto-em-camadas.pdf')
    # JPEG 2000 com um bloco XML de metadados antes da imagem.
    buffer = io.BytesIO()
    noise().save(buffer, 'JPEG2000')
    data = buffer.getvalue()
    at = data.index(b'jp2c') - 4
    note = f'<x:xmpmeta><dc:creator>{SECRET}</dc:creator></x:xmpmeta>'.encode()
    scan = pypdf.PdfWriter(clone_from=str(d/'foto-em-texto.pdf'))
    for item in scan._objects:
        item = item.get_object()
        if isinstance(item, pypdf.generic.StreamObject) and item.get('/Subtype') == '/Image':
            item._data = data[:at] + struct.pack('>I', len(note) + 8) + b'xml ' + note + data[at:]
            item[name('/Filter')] = name('/JPXDecode')
    scan.write(d/'digitalizado.pdf')
    signed = pypdf.PdfWriter(clone_from=str(d/'relatorio.pdf'))
    signed.root_object[pypdf.generic.NameObject('/Perms')] = pypdf.generic.DictionaryObject({
        pypdf.generic.NameObject('/DocMDP'): pypdf.generic.DictionaryObject({
            pypdf.generic.NameObject('/Type'): pypdf.generic.NameObject('/Sig'),
            pypdf.generic.NameObject('/ByteRange'): pypdf.generic.ArrayObject([pypdf.generic.NumberObject(0)])})})
    signed.write(d/'assinado.pdf')


def generate(d):
    d.mkdir(parents=True, exist_ok=True)
    generate_images(d)
    generate_media(d)
    generate_pdf(d, generate_documents(d))


# ---------- Conferência ----------
REFUSED = {'com-senha.pdf', 'assinado.pdf'}
SECRET_FORMS = [SECRET.encode(), SECRET.encode('utf-16-le'), SECRET.encode('utf-16-be')]


def has_secret(data):
    return any(s in data for s in SECRET_FORMS)


def check_zip(data, name):
    with zipfile.ZipFile(io.BytesIO(data)) as pack:
        assert pack.testzip() is None, name
        for item in pack.namelist():
            inner = pack.read(item)
            assert not has_secret(inner), f'{name} → {item}'
            if item.lower().endswith(('.xlsx', '.docx', '.pptx')):
                check_zip(inner, f'{name} → {item}')


def compare_image(a_path, b_path):
    with Image.open(a_path) as a, Image.open(b_path) as b:
        assert (a.format == b.format or (a.format, b.format) == ('MPO', 'JPEG')) and a.mode == b.mode and a.size == b.size, 'forma'
        # MPO: só a foto principal vai para a cópia.
        frames = getattr(b, 'n_frames', 1)
        if a.format not in ('MPO', 'JPEG'):
            assert getattr(a, 'n_frames', 1) == frames, 'quadros'
        turned = [ImageOps.exif_transpose(k) for k in (a, b)]
        assert turned[0].size == turned[1].size and turned[0].convert('RGBA').tobytes() == turned[1].convert('RGBA').tobytes(), 'rotação'
        for n in range(frames):
            a.seek(n)
            b.seek(n)
            assert a.convert('RGBA').tobytes() == b.convert('RGBA').tobytes(), f'pixels do quadro {n}'
            assert a.info.get('duration') == b.info.get('duration'), 'duração'
        assert a.info.get('icc_profile') == b.info.get('icc_profile'), 'perfil de cor'
        if a.format in ('PNG', 'BMP', 'TIFF') or a_path.name == 'base.jpg':
            x, y = [tuple(round(float(v)) for v in k.info.get('dpi', ())) for k in (a, b)]
            assert x == y, f'resolução {x} {y}'


def media_hash(path, kinds):
    maps = sum((['-map', f'0:{k}?'] for k in kinds), [])
    out = subprocess.run([FFMPEG, '-v', 'error', '-i', str(path), *maps, '-c', 'copy', '-f', 'streamhash', '-'], capture_output=True, text=True, check=True)
    return [line.split(',', 1)[1] for line in out.stdout.splitlines() if ',' in line]


def compare_media(a, b):
    kinds = ['a'] if a.suffix in ('.m4a', '.mp3') else ['v', 'a']
    if a.stem == 'legenda':
        kinds.append('s')
    assert media_hash(a, kinds) == media_hash(b, kinds), 'fluxo de vídeo ou áudio'
    done = subprocess.run([FFMPEG, '-v', 'error', '-i', str(b), '-f', 'null', '-'], capture_output=True, text=True)
    assert not done.returncode and not done.stderr.strip(), done.stderr
    probe = lambda p: json.loads(subprocess.run([FFPROBE, '-v', 'error', '-show_format', '-show_streams', '-of', 'json', str(p)], capture_output=True, text=True, check=True).stdout)
    pa, pb = probe(a), probe(b)
    assert abs(float(pa['format']['duration']) - float(pb['format']['duration'])) < .06, 'duração'
    tags = {k.lower() for k in pb['format'].get('tags', {})} - {'major_brand', 'minor_version', 'compatible_brands'}
    assert not tags, tags
    for s in pb['streams']:
        left = {k: v for k, v in s.get('tags', {}).items() if k not in ('language', 'encoder') and v != '[0][0][0][0]'}
        assert not left and s['codec_type'] != 'data', (left, s['codec_type'])
        assert 'encoder' not in s.get('tags', {}) or a.suffix == '.mp3', s


def compare_pdf(a_path, b_path):
    with pymupdf.open(a_path) as a, pymupdf.open(b_path) as b:
        assert not b.is_repaired, 'PDF precisou de reparo'
        assert len(a) == len(b), 'páginas'
        assert not any(v for k, v in b.metadata.items() if k not in ('format', 'encryption')), b.metadata
        assert not b.get_xml_metadata()
        assert a.get_toc() == b.get_toc(), 'sumário'
        for x, y in zip(a, b):
            assert x.get_text() == y.get_text() and x.get_pixmap(dpi=50).samples == y.get_pixmap(dpi=50).samples, 'aparência'
            assert [w.field_name + str(w.field_value) for w in x.widgets()] == [w.field_name + str(w.field_value) for w in y.widgets()], 'formulário'
            assert [n.info['content'] for n in x.annots()] == [n.info['content'] for n in y.annots()], 'anotações'
        for n in range(1, b.xref_length()):
            if b.xref_is_stream(n):
                assert not has_secret(b.xref_stream(n) or b'') and not has_secret(b.xref_stream_raw(n) or b''), n
            assert SECRET not in b.xref_object(n), b.xref_object(n)
            # Uma foto só pode sair com metadados escondidos se ainda estiver em outra camada.
            assert not re.search(r'(?:ASCII\w+|Flate)Decode\s*/(?:DCT|JPX)Decode', b.xref_object(n)), 'foto em camadas'
    reader = pypdf.PdfReader(b_path, strict=True)
    assert not reader.metadata and len(reader.pages)


def compare_document(a, b):
    if a.suffix == '.docx':
        x, y = Document(a), Document(b)
        assert [p.text for p in x.paragraphs] == [p.text for p in y.paragraphs]
        assert [c.text for c in x.comments] == [c.text for c in y.comments]
        assert all(c.author == 'Autor 1' for c in y.comments) and len(y.inline_shapes) == len(x.inline_shapes)
    elif a.suffix == '.xlsx':
        x, y = load_workbook(a).active, load_workbook(b).active
        assert [[c.value for c in r] for r in x] == [[c.value for c in r] for r in y]
        assert y['A1'].comment.author == 'Autor 1' and VISIBLE in y['A1'].comment.text and len(y._images) == 1
    elif a.suffix == '.pptx':
        x, y = Presentation(a), Presentation(b)
        assert y.slides[0].shapes.title.text == VISIBLE and VISIBLE in y.slides[0].notes_slide.notes_text_frame.text
        assert len(x.slides[0].shapes) == len(y.slides[0].shapes)
    else:
        load(str(b))
        with zipfile.ZipFile(b) as pack:
            assert pack.infolist()[0].filename == 'mimetype' and not pack.infolist()[0].compress_type
            assert VISIBLE.encode() in pack.read('content.xml') and 'meta.xml' not in pack.namelist()
            assert b'"meta.xml"' not in pack.read('META-INF/manifest.xml')


ALLOWED = re.compile(
    r'^(?:SourceFile|ExifTool|System|File|Composite|Track\d+|Meta|QuickTime|PNG(?:-pHYs|-cHRM)?|APNG|GIF|RIFF|JFIF|Adobe|MPEG|'
    r'ICC[-_].*|PDF|IFD\d|ExifIFD|APP14|HEIC|HEIF|AVIF|ZIP|XML|SubIFD|FlashPix|WebP|LAME|Xing|MPF?0?)$')
IFD_OK = re.compile(
    r'^(?:Orientation|ImageWidth|ImageHeight|BitsPerSample|Compression|PhotometricInterpretation|StripOffsets|SamplesPerPixel|'
    r'RowsPerStrip|StripByteCounts|[XY]Resolution|ResolutionUnit|PlanarConfiguration|Predictor|ColorMap|SubfileType|FillOrder|'
    r'T[46]Options|Tile\w+|YCbCr\w+|ReferenceBlackWhite|ExtraSamples|SampleFormat|JPEGTables|InkSet|PageNumber|OldSubfileType|PreviewImage\w*)$')


def check_exiftool(folder):
    tool = os.environ.get('EXIFTOOL_PATH') or shutil.which('exiftool')
    assert tool, 'Defina EXIFTOOL_PATH'
    out = subprocess.run([tool, '-j', '-a', '-u', '-G1', '-ee', str(folder)], capture_output=True)
    entries = json.loads(out.stdout.decode('utf-8', 'replace'))
    bad = []
    for entry in entries:
        name = Path(entry['SourceFile']).name
        for key, value in entry.items():
            group, _, tag = key.rpartition(':')
            if (SECRET in str(value) and tag not in ('FileName', 'Directory', 'SourceFile')
                    or group and not ALLOWED.match(group)
                    or group.startswith('IFD') and not IFD_OK.match(tag)
                    or re.search(r'GPS|Creator|Author|Producer|Software|SerialNumber', tag) and not group.startswith('ICC')
                    or re.search(r'(?:Create|Modify)Date$', tag) and group not in ('System', 'ZIP')
                    and not str(value).startswith('0000')):
                bad.append(f'{name}: {key}={str(value)[:80]}')
    assert not bad, '\n'.join(bad)
    return len(entries)


def verify(d, clean):
    total = 0
    for a in sorted(d.iterdir()):
        b = clean/a.name
        if a.name in REFUSED:
            assert not b.exists(), a.name
            continue
        assert b.exists(), f'sem cópia: {a.name}'
        data = b.read_bytes()
        try:
            assert not has_secret(data), 'marca encontrada'
            if data.startswith(b'PK'):
                check_zip(data, a.name)
                compare_document(a, b)
            elif a.suffix == '.pdf':
                compare_pdf(a, b)
            elif a.suffix in ('.mp4', '.mov', '.m4v', '.m4a', '.mp3'):
                compare_media(a, b)
            else:
                # O Pillow não abre o original cortado; a cópia deve ser igual à do arquivo inteiro.
                compare_image(d/'base.jpg' if a.name == 'semfim.jpg' else a, b)
        except AssertionError as e:
            raise AssertionError(f'{a.name}: {e}') from e
        total += 1
    print(total, 'cópias conferidas;', check_exiftool(clean), 'lidas pelo ExifTool')


if __name__ == '__main__':
    if sys.argv[1] == 'generate':
        generate(Path(sys.argv[2]))
    else:
        verify(Path(sys.argv[2]), Path(sys.argv[3]))
