from pathlib import Path

from django.core.files import File
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from config.models import WorkReport

COVER = Path(__file__).resolve().parents[2] / 'fixtures' / 'workreports' / 'midterm-2026-27.jpg'
TITLE = 'Mid Term Work Report 2026-27'


class Command(BaseCommand):
    help = (
        "Add the 2026-27 mid term work report and delete the 2021-22 one. "
        "Pass the shareable link of the PDF with --url. Safe to re-run. Use --dry-run to preview."
    )

    def add_arguments(self, parser):
        parser.add_argument('--url', required=True, help='Shareable link to the report PDF (for example a Google Drive link).')
        parser.add_argument('--dry-run', action='store_true', help='Show what would change without saving.')

    def handle(self, *args, **options):
        dry = options['dry_run']
        with transaction.atomic():
            old = WorkReport.objects.filter(title__contains='2021-22')
            for r in old:
                self.stdout.write(f"  - delete  {r.title}")
            if not dry:
                old.delete()

            report = WorkReport.objects.filter(title=TITLE).first()
            if report is None:
                self.stdout.write(f"  + create  {TITLE}")
                if not dry:
                    report = WorkReport(title=TITLE, url=options['url'])
                    with open(COVER, 'rb') as f:
                        report.image.save('midterm-2026-27.jpg', File(f), save=False)
                    report.save()
            elif report.url != options['url']:
                self.stdout.write(f"  ~ update  {TITLE} (link)")
                if not dry:
                    report.url = options['url']
                    report.save(update_fields=['url'])
            else:
                self.stdout.write(f"  = same    {TITLE}")
            if dry:
                transaction.set_rollback(True)
        self.stdout.write(self.style.SUCCESS(('DRY RUN, nothing saved. ' if dry else '') + 'Done.'))
