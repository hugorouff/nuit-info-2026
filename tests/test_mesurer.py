import importlib.util
import json
from pathlib import Path
import sys
from unittest.mock import Mock, patch

import pytest


spec = importlib.util.spec_from_file_location(
    "mesurer", Path(__file__).resolve().parents[1] / "bin" / "mesurer.py"
)
mesurer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mesurer)


@pytest.mark.parametrize(
    ("arguments", "erreur"),
    [
        (["--visiteurs", "0"], "doit être positif"),
        (["--tours", "0"], "doit être positif"),
        (["--conteneur=-f"], "identifiant de conteneur Docker valide"),
        (["--pid", "-1"], "PID doit être un entier positif"),
        (["--rapport", "../sortie.json"], "dossier courant"),
        (["--rapport", "."], "dossier courant"),
    ],
)
def test_refuse_les_arguments_invalides(monkeypatch, tmp_path, capsys, arguments, erreur):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(sys, "argv", ["mesurer.py", *arguments])
    requete = Mock()
    monkeypatch.setattr(mesurer, "fetch", requete)
    with pytest.raises(SystemExit) as exc:
        mesurer.main()
    assert exc.value.code == 2
    assert erreur in capsys.readouterr().err
    requete.assert_not_called()


def test_ecrit_le_rapport_dans_le_dossier_courant(monkeypatch, tmp_path, capsys):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(
        sys, "argv", ["mesurer.py", "--visiteurs", "2", "--tours", "1", "--rapport", "mesure.json"]
    )
    monkeypatch.setattr(mesurer, "fetch", lambda url, chemin: 42)
    assert mesurer.main() == 0
    rapport = json.loads((tmp_path / "mesure.json").read_text(encoding="utf-8"))
    assert rapport == json.loads(capsys.readouterr().out)
    assert rapport["requetes"] == 2 * len(mesurer.PATHS)
    assert rapport["mediane_ms"] == 42


def test_lit_le_pic_rss_du_processus(monkeypatch, capsys):
    monkeypatch.setattr(sys, "argv", ["mesurer.py", "--pid", "123", "--visiteurs", "1", "--tours", "1"])
    monkeypatch.setattr(mesurer, "fetch", lambda url, chemin: 12)
    with patch.object(Path, "read_text", return_value="Nom:\tphp\nVmHWM:\t25000 kB\n") as lecture:
        assert mesurer.main() == 0
    lecture.assert_called_once_with(encoding="utf-8")
    rapport = json.loads(capsys.readouterr().out)
    assert rapport["pic_octets"] == 25_600_000
    assert "pic RSS" in rapport["perimetre"]


@pytest.mark.parametrize(("pic", "code"), [(280_000_000, 0), (301_000_000, 1)])
def test_mesure_du_conteneur_et_seuil(monkeypatch, capsys, pic, code):
    monkeypatch.setattr(sys, "argv", ["mesurer.py", "--conteneur", "musee-1"])
    monkeypatch.setattr(mesurer, "fetch", lambda url, chemin: 15)
    commande = Mock(return_value=str(pic))
    monkeypatch.setattr(mesurer.subprocess, "check_output", commande)
    assert mesurer.main() == code
    commande.assert_called_once_with(
        ["docker", "exec", "musee-1", "cat", "/sys/fs/cgroup/memory.peak"], text=True
    )
    assert json.loads(capsys.readouterr().out)["sous_300_mo"] == (code == 0)


@pytest.mark.parametrize(("statut", "contenu"), [(200, b""), (503, b"maintenance")])
def test_refuse_une_reponse_http_inutilisable(statut, contenu):
    reponse = Mock(status=statut)
    reponse.read.return_value = contenu
    with patch.object(mesurer, "urlopen") as ouvrir:
        ouvrir.return_value.__enter__.return_value = reponse
        with pytest.raises(ValueError, match="Réponse inattendue"):
            mesurer.fetch("https://musee.example/", "/collection")
        ouvrir.assert_called_once_with("https://musee.example/collection", timeout=10)


def test_mesure_une_reponse_http_reussie():
    reponse = Mock(status=200)
    reponse.read.return_value = b"collection"
    with patch.object(mesurer, "urlopen") as ouvrir:
        ouvrir.return_value.__enter__.return_value = reponse
        with patch.object(mesurer.time, "perf_counter", side_effect=[1.0, 1.125]):
            assert mesurer.fetch("https://musee.example", "/collection") == 125.0
