import secrets
import unittest

from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings
from app.main import create_app


def _strong_secret() -> str:
    return secrets.token_urlsafe(48)


class TestDeploymentSecurityConfig(unittest.TestCase):
    """Verify dev defaults vs strict deployed-mode security validation."""

    def test_dev_defaults_generate_ephemeral_jwt_secret_and_local_cors(self) -> None:
        dev_a = Settings(app_env="development", _env_file=None)
        dev_b = Settings(app_env="development", _env_file=None)

        self.assertFalse(dev_a.is_deployed)
        self.assertGreaterEqual(len(dev_a.jwt_secret_key), 32)
        self.assertNotEqual(dev_a.jwt_secret_key, "dev-only-insecure-secret-change-me")
        self.assertNotEqual(dev_a.jwt_secret_key, dev_b.jwt_secret_key)
        self.assertIn("http://localhost:5173", dev_a.cors_allowed_origins)

    def test_production_rejects_missing_or_insecure_jwt_and_demo_admin(self) -> None:
        with self.assertRaises(ValidationError) as ctx_missing_jwt:
            Settings(
                app_env="production",
                demo_admin_email="ops@heritagesetu.org",
                demo_admin_password="StrongAdminPassword!2026",
                cors_allowed_origins=["https://heritagesetu.org"],
                _env_file=None,
            )
        self.assertIn("JWT_SECRET_KEY", str(ctx_missing_jwt.exception))

        with self.assertRaises(ValidationError):
            Settings(
                app_env="production",
                jwt_secret_key="dev-only-insecure-secret-change-me",
                demo_admin_email="ops@heritagesetu.org",
                demo_admin_password="StrongAdminPassword!2026",
                cors_allowed_origins=["https://heritagesetu.org"],
                _env_file=None,
            )

        with self.assertRaises(ValidationError):
            Settings(
                app_env="production",
                jwt_secret_key=_strong_secret(),
                demo_admin_email="admin@heritagesetu.demo",
                demo_admin_password="StrongAdminPassword!2026",
                cors_allowed_origins=["https://heritagesetu.org"],
                _env_file=None,
            )

        secret_probe = "demo-admin-password"
        with self.assertRaises(ValidationError) as ctx_weak_admin:
            Settings(
                app_env="production",
                jwt_secret_key=_strong_secret(),
                demo_admin_email="ops@heritagesetu.org",
                demo_admin_password=secret_probe,
                cors_allowed_origins=["https://heritagesetu.org"],
                _env_file=None,
            )
        # Error messages must never echo secret values
        self.assertNotIn(secret_probe, str(ctx_weak_admin.exception))

    def test_public_demo_mode_requires_explicit_flag_and_public_base_url(self) -> None:
        with self.assertRaises(ValidationError):
            Settings(
                app_env="demo",
                enable_public_demo=False,
                jwt_secret_key=_strong_secret(),
                demo_admin_email="ops@heritagesetu.org",
                demo_admin_password="StrongAdminPassword!2026",
                public_base_url="https://demo.heritagesetu.org",
                cors_allowed_origins=["https://demo.heritagesetu.org"],
                _env_file=None,
            )

        valid_demo = Settings(
            app_env="demo",
            enable_public_demo=True,
            jwt_secret_key=_strong_secret(),
            demo_admin_email="ops@heritagesetu.org",
            demo_admin_password="StrongAdminPassword!2026",
            public_base_url="https://demo.heritagesetu.org",
            cors_allowed_origins="https://demo.heritagesetu.org, https://www.heritagesetu.org/",
            _env_file=None,
        )
        self.assertTrue(valid_demo.is_deployed)
        self.assertEqual(
            valid_demo.cors_allowed_origins,
            ["https://demo.heritagesetu.org", "https://www.heritagesetu.org"],
        )

    def test_cors_rejects_wildcards_and_missing_deployed_origins(self) -> None:
        with self.assertRaises(ValidationError):
            Settings(
                app_env="development",
                cors_allowed_origins=["*"],
                _env_file=None,
            )

        with self.assertRaises(ValidationError):
            Settings(
                app_env="production",
                jwt_secret_key=_strong_secret(),
                demo_admin_email="ops@heritagesetu.org",
                demo_admin_password="StrongAdminPassword!2026",
                cors_allowed_origins=[],
                _env_file=None,
            )


class TestCORSMiddleware(unittest.TestCase):
    """Verify explicit CORS preflight, blocked origins, and preserved app routes."""

    def test_allowed_origin_preflight_and_auth_headers_work_while_evil_origin_blocked(
        self,
    ) -> None:
        prod_settings = Settings(
            app_env="production",
            jwt_secret_key=_strong_secret(),
            demo_admin_email="ops@heritagesetu.org",
            demo_admin_password="StrongAdminPassword!2026",
            cors_allowed_origins=["https://app.heritagesetu.org"],
            _env_file=None,
        )
        client = TestClient(create_app(prod_settings))

        # Allowed preflight succeeds with explicit methods & headers
        preflight_ok = client.options(
            "/designs",
            headers={
                "Origin": "https://app.heritagesetu.org",
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "Authorization, Content-Type",
            },
        )
        self.assertEqual(preflight_ok.status_code, 200)
        self.assertEqual(
            preflight_ok.headers.get("access-control-allow-origin"),
            "https://app.heritagesetu.org",
        )
        self.assertEqual(
            preflight_ok.headers.get("access-control-allow-credentials"),
            "true",
        )
        allowed_headers = preflight_ok.headers.get("access-control-allow-headers", "").lower()
        self.assertIn("authorization", allowed_headers)
        self.assertIn("content-type", allowed_headers)

        # Unauthorized origin is rejected on preflight and receives no ACAO header on GET
        preflight_bad = client.options(
            "/designs",
            headers={
                "Origin": "https://evil.example.com",
                "Access-Control-Request-Method": "GET",
            },
        )
        self.assertEqual(preflight_bad.status_code, 400)
        self.assertNotIn("access-control-allow-origin", preflight_bad.headers)

        get_bad = client.get(
            "/heritagesetu/new", headers={"Origin": "https://evil.example.com"}
        )
        self.assertEqual(get_bad.status_code, 200)
        self.assertNotIn("access-control-allow-origin", get_bad.headers)

        # Preserved routes & Scalar docs still respond cleanly
        self.assertEqual(client.get("/heritagesetu/new").status_code, 200)
        self.assertEqual(client.get("/scalar").status_code, 200)
        self.assertEqual(client.get("/openapi.json").status_code, 200)


if __name__ == "__main__":
    unittest.main()
