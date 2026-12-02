
from django.core.management.base import BaseCommand
from django.contrib.auth.models import Group, User
from django.core.exceptions import ValidationError
from django.contrib.auth.password_validation import validate_password


class Command(BaseCommand):
    help = "Tạo các nhóm người dùng mặc định"

    def add_arguments(self, parser):
        parser.add_argument("--create-employee", action="store_true")
        parser.add_argument("--username")
        parser.add_argument("--password")
        parser.add_argument("--email", default="")

    def handle(self, *args, **options):
        for name in ["Customer", "Employee"]:
            group, created = Group.objects.get_or_create(
                name=name
            )

            if created:
                self.stdout.write(self.style.SUCCESS(f"Created group {name}"))
            else:
                self.stdout.write(f"Group {name} already exists")

        if options["create_employee"]:
            username = options["username"]
            password = options["password"]
            if not username or not password:
                raise ValueError("Cần truyền --username và --password khi tạo nhân viên.")
            if User.objects.filter(username=username).exists():
                raise ValueError(f"Tài khoản '{username}' đã tồn tại.")
            try:
                validate_password(password)
            except ValidationError as error:
                raise ValueError("; ".join(error.messages))
            user = User.objects.create_user(
                username=username,
                email=options["email"],
                password=password,
            )
            user.groups.add(Group.objects.get(name="Employee"))
            self.stdout.write(self.style.SUCCESS(
                f"Created employee account '{username}'."
            ))
