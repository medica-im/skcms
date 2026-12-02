"""Point every worker site's directory at the path its layout serves it on.

Run inside the backend's django container:
    DIRECTORY_PATH=/annuaire python manage.py shell < tests/fixtures/set_worker_directory_path.py

seed_worker_sites.py copies Setting from gadagne once and never touches it
again, so a worker site cannot change layout by being re-seeded. Setting.path is
where the app puts the directory page ('/' is the home page), and has to agree
with the skvar branch the worker renders (scripts/e2e-workers.sh, "layout").
"""
import os

from directory.models.core import Directory, Setting

path = os.environ["DIRECTORY_PATH"]

changed = 0
for directory in Directory.objects.filter(name__regex=r"^e2e-w[0-9]+$"):
    setting, _ = Setting.objects.get_or_create(directory=directory)
    if setting.path != path:
        setting.path = path
        setting.save(update_fields=["path"])
        changed += 1

print(f"WORKER_DIRECTORY_PATH {path!r} changed={changed}")
