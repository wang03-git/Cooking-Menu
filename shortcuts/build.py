"""Build the Safari share shortcut on macOS. Only the public template is signed."""
import plistlib
import subprocess
import tempfile
import uuid
from pathlib import Path

root = Path(__file__).resolve().parent
uid = str(uuid.uuid4()).upper()

def token(**value):
    return dict(WFSerializationType='WFTextTokenAttachment', Value=value)

def action(name, **params):
    return dict(WFWorkflowActionIdentifier='is.workflow.actions.' + name,
                WFWorkflowActionParameters=params)

workflow = dict(
    WFWorkflowName='送到瑶瑶小厨',
    WFWorkflowTypes=['ActionExtension'],
    WFWorkflowInputContentItemClasses=['WFSafariWebPageContentItem'],
    WFWorkflowHasShortcutInputVariables=True,
    WFWorkflowIcon=dict(WFWorkflowIconStartColor=4271458815, WFWorkflowIconGlyphNumber=59771),
    WFWorkflowActions=[
        action('runjavascriptonwebpage', UUID=uid, WFInput=token(Type='ExtensionInput'),
               WFJavaScript=(root/'share.js').read_text()),
        action('openurl', WFInput=token(Type='ActionOutput', OutputUUID=uid, OutputName='JavaScript Result'))
    ])
with tempfile.TemporaryDirectory() as temp:
    src = Path(temp)/'送到瑶瑶小厨.shortcut'
    src.write_bytes(plistlib.dumps(workflow, fmt=plistlib.FMT_BINARY))
    subprocess.run(['shortcuts','sign','--mode','anyone','--input',src,'--output',
                    root.parent/'public'/'recipe.shortcut'],check=True)
