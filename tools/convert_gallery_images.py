#!/usr/bin/env python3
"""사진첩 이미지(JPG)를 WebP로 변환하고 gallery.json을 갱신합니다.

    python3 tools/convert_gallery_images.py                     # 변환 + gallery.json 갱신
    python3 tools/convert_gallery_images.py --backup ~/backup    # 원본 JPG를 백업한 뒤 변환
    python3 tools/convert_gallery_images.py --remove-jpg         # 변환 뒤 원본 JPG 삭제
    python3 tools/convert_gallery_images.py --check              # 변환 없이 상태만 확인

- 그리드 썸네일(assets/gallery/thumb)은 품질 80, 크게 보기(assets/gallery/full)는 품질 82
- 이미 .webp 가 있고 원본 JPG보다 최신이면 다시 만들지 않습니다.
- 실패한 파일은 건너뛰고 마지막에 목록으로 알려 줍니다.

Pillow 가 필요합니다: python3 -m pip install pillow
"""

import argparse
import json
import os
import shutil
import sys

from PIL import Image, features

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GALLERY_JSON = os.path.join(ROOT, "gallery.json")
QUALITY = {"thumb": 76, "full": 78}


def webp_path(path):
    base, ext = os.path.splitext(path)
    if ext.lower() in (".jpg", ".jpeg", ".png"):
        return base + ".webp"
    return path


def convert(src, dest, quality):
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    im = Image.open(src)
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGB")
    im.save(dest, "WEBP", quality=quality, method=6)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--backup", help="원본 이미지를 보관할 폴더 (리포 밖 권장)")
    parser.add_argument("--remove-jpg", action="store_true", help="변환 뒤 원본 JPG 삭제")
    parser.add_argument("--check", action="store_true", help="변환하지 않고 상태만 확인")
    parser.add_argument("--force", action="store_true", help="최신 webp 도 다시 변환")
    args = parser.parse_args()

    if not args.check and not features.check("webp"):
        sys.exit("이 Pillow 는 WebP 저장을 지원하지 않습니다. pillow 를 업그레이드해 주세요.")

    with open(GALLERY_JSON, encoding="utf-8") as fh:
        data = json.load(fh)
    photos = data["photos"] if isinstance(data, dict) else data

    converted = 0
    skipped = 0
    failed = []
    bytes_before = 0
    bytes_after = 0

    for photo in photos:
        for kind in ("thumb", "src"):
            rel = photo.get(kind)
            if not rel:
                continue
            src = os.path.join(ROOT, rel)
            dest_rel = webp_path(rel)
            dest = os.path.join(ROOT, dest_rel)
            if not os.path.exists(src):
                if dest != src and os.path.exists(dest):
                    # 이미 변환되어 원본만 정리된 상태
                    skipped += 1
                    bytes_before += os.path.getsize(dest)
                    bytes_after += os.path.getsize(dest)
                    photo[kind] = dest_rel.replace(os.sep, "/")
                else:
                    failed.append(f"{rel} (파일 없음)")
                continue
            if dest == src:
                # 이미 webp
                bytes_before += os.path.getsize(src)
                bytes_after += os.path.getsize(src)
                photo[kind] = dest_rel.replace(os.sep, "/")
                continue

            bytes_before += os.path.getsize(src)
            up_to_date = (
                os.path.exists(dest)
                and os.path.getmtime(dest) >= os.path.getmtime(src)
                and not args.force
            )
            if up_to_date:
                skipped += 1
                if args.backup:
                    backup_path = os.path.join(args.backup, rel)
                    if not os.path.exists(backup_path):
                        os.makedirs(os.path.dirname(backup_path), exist_ok=True)
                        shutil.copy2(src, backup_path)
            elif args.check:
                print(f"변환 필요: {rel}")
            else:
                if args.backup:
                    backup_path = os.path.join(args.backup, rel)
                    os.makedirs(os.path.dirname(backup_path), exist_ok=True)
                    shutil.copy2(src, backup_path)
                try:
                    convert(src, dest, QUALITY["thumb" if kind == "thumb" else "full"])
                except Exception as exc:  # noqa: BLE001 - report and continue
                    failed.append(f"{rel} ({type(exc).__name__}: {exc})")
                    continue
                converted += 1

            if os.path.exists(dest):
                bytes_after += os.path.getsize(dest)
                photo[kind] = dest_rel.replace(os.sep, "/")
                if args.remove_jpg and not args.check:
                    os.remove(src)

    if not args.check:
        with open(GALLERY_JSON, "w", encoding="utf-8") as fh:
            json.dump(data, fh, ensure_ascii=False, indent=2)
            fh.write("\n")

    mode = "확인" if args.check else "변환"
    print(f"{mode} 완료: 변환 {converted}개 · 이미 최신 {skipped}개 · 사진 {len(photos)}장")
    if bytes_before and bytes_after:
        saved = 100 * (1 - bytes_after / bytes_before)
        print(
            "용량 %.1f MB → %.1f MB (%.0f%% 감소)"
            % (bytes_before / 1048576, bytes_after / 1048576, saved)
        )
    if failed:
        print("실패/누락:")
        for item in failed:
            print("  -", item)
        sys.exit(1)


if __name__ == "__main__":
    main()
