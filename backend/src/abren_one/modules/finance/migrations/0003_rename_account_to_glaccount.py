from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("finance", "0002_alter_account_currency_alter_journalentry_currency"),
    ]

    operations = [
        migrations.RenameModel(
            old_name="Account",
            new_name="GLAccount",
        ),
        migrations.AlterModelTable(
            name="glaccount",
            table="finance_gl_account",
        ),
    ]
