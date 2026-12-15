from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("programs", "0003_alter_project_budget_currency"),
    ]

    operations = [
        migrations.RenameModel(
            old_name="Activity",
            new_name="ProjectActivity",
        ),
        migrations.AlterModelTable(
            name="projectactivity",
            table="programs_project_activity",
        ),
    ]
