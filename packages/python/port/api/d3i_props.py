import re
from collections import Counter
from dataclasses import dataclass, field
from typing import Any, Optional
from urllib.parse import parse_qs, urlparse

import pandas as pd

import port.api.props as props

@dataclass
class PropsUIPromptConsentFormTableViz:
    """
    Table to be shown to the participant prior to donation.

    Attributes:
        id (str): A unique string to identify the table after donation.
        title (Translatable): Title of the table.
        data_frame (pd.DataFrame | Dict[str, Dict[str, Any]]): Table to be shown can be a pandas DataFrame or a dictionary.
        description (Optional[Translatable]): Optional description of the table.
        help (Optional[Translatable]): Optional help shown from the button next to the title; replaces the default help for tables.
        visualizations (Optional[list]): Optional visualizations to be shown.
        folded (Optional[bool]): No longer has an effect: tables are always shown. Kept so existing configs stay valid.
        delete_option (Optional[bool]): Whether to show a delete option for the table.
        date_columns (Optional[dict]): Per date column, how the raw value is encoded (ADR-0043)
        date_locale (Optional[str]): BCP 47 locale the export rendered its dates in (Google, YouTube)
        display_timezone (Optional[str]): IANA zone the consent page displays and buckets in
        summary_columns (Optional[list[str]]): One or two columns a row shows while folded, on a phone and in the cards view; None uses the default (first column, first date column)
        view (Optional[str]): How the table's donated rows are presented, a name from ``TABLE_VIEWS``; None shows the table
        phone_view (Optional[str]): The view on phones (narrower than 640 px), a name from ``TABLE_VIEWS``; None shows ``view`` on every screen
        extraction_errors (dict[str, int]): Error counts from extracting this table, e.g. skipped messages (ADR-0053); donated with the table as "extraction errors"
        notice (Optional[Translatable]): A highlighted notice under the table's description, e.g. that some of its data could not be read (ADR-0053)

    Examples::

        data_frame_df = pd.DataFrame([
            {"column1": 1, "column2": 4},
            {"column1": 2, "column2": 5},
            {"column1": 3, "column2": 6},
        ])

        example1 = PropsUIPromptConsentFormTableViz(
            id="example1",
            title=props.Translatable({
                "en": "Table as DataFrame",
                "nl": "Tabel als DataFrame",
            }),
            data_frame=data_frame_df,
        )

        data_frame_dict = {
            "column1": {"0": 1, "1": 4},
            "column2": {"0": 2, "1": 5},
            "column3": {"0": 3, "1": 6},
        }

        example2 = PropsUIPromptConsentFormTableViz(
            id="example2",
            title=props.Translatable({
                "en": "Table as Dictionary",
                "nl": "Tabel als woordenboek",
            }),
            data_frame=data_frame_dict,
        )
    """
    id: str
    title: props.Translatable
    data_frame: pd.DataFrame
    description: Optional[props.Translatable] = None
    help: Optional[props.Translatable] = None
    visualizations: Optional[list] = None
    headers: Optional[dict[str, props.Translatable]] = None
    folded: Optional[bool] = False
    delete_option: Optional[bool] = True
    date_columns: Optional[dict[str, dict[str, Any]]] = None
    date_locale: Optional[str] = None
    display_timezone: Optional[str] = None
    summary_columns: Optional[list[str]] = None
    view: Optional[str] = None
    phone_view: Optional[str] = None
    extraction_errors: dict[str, int] = field(default_factory=dict)
    notice: Optional[props.Translatable] = None

    def translate_data_frame(self):
        if isinstance(self.data_frame, pd.DataFrame):
            return self.data_frame.to_json()
        else:
            return self.data_frame

    def toDict(self):
        """
        Convert the object to a dictionary.

        Returns:
            dict: A dictionary representation of the object.
        """
        dict = {}
        dict["__type__"] = "PropsUIPromptConsentFormTableViz"
        dict["id"] = self.id
        dict["title"] = self.title.toDict()
        dict["data_frame"] = self.translate_data_frame()
        dict["description"] = self.description.toDict() if self.description else None
        if self.help:
            dict["help"] = self.help.toDict()
        dict["visualizations"] = self.visualizations if self.visualizations else None
        if self.headers:
            dict["headers"] = {key: value.toDict() for key, value in self.headers.items()}
        dict["folded"] = self.folded
        dict["delete_option"] = self.delete_option
        if self.date_columns:
            dict["date_columns"] = self.date_columns
        if self.date_locale:
            dict["date_locale"] = self.date_locale
        if self.display_timezone:
            dict["display_timezone"] = self.display_timezone
        if self.summary_columns:
            dict["summary_columns"] = self.summary_columns
        if self.view:
            dict["view"] = self.view
        if self.phone_view:
            dict["phone_view"] = self.phone_view
        dict["extraction_errors"] = {key: int(n) for key, n in self.extraction_errors.items()}
        if self.notice:
            dict["notice"] = self.notice.toDict()
        return dict


_YOUTUBE_ID = re.compile(r"[A-Za-z0-9_-]{11}")
_YOUTUBE_HOSTS = {"youtube.com", "m.youtube.com", "youtube-nocookie.com", "youtu.be"}


def youtube_video_id(url: str) -> Optional[str]:
    """Return the video id of a YouTube URL, or None if *url* is not one.

    Accepts watch, short (youtu.be), embed and shorts URLs. Keep in step with
    ``youtubeVideoId`` in packages/data-collector/src/components/consent_form_viz/youtube_video_player.ts,
    which builds the embed from the same id.
    """
    parsed = urlparse(url.strip())
    host = (parsed.hostname or "").removeprefix("www.")
    if parsed.scheme not in ("http", "https") or host not in _YOUTUBE_HOSTS:
        return None
    if host == "youtu.be":
        candidate = parsed.path.lstrip("/").split("/")[0]
    elif parsed.path == "/watch":
        candidate = parse_qs(parsed.query).get("v", [""])[0]
    else:
        parts = parsed.path.strip("/").split("/")
        candidate = parts[1] if len(parts) >= 2 and parts[0] in ("embed", "shorts") else ""
    return candidate if _YOUTUBE_ID.fullmatch(candidate) else None


@dataclass
class ConsentExplainer:
    """
    Foldable explanation of the donation process at the top of the consent page.

    Every field is optional: an unset title or text shows the front end's
    default, and without a video URL no video is shown.

    Attributes:
        title (Optional[Translatable]): Label of the button that unfolds the explanation.
        text (Optional[Translatable]): The explanation; a blank line starts a new paragraph.
        video_url (Optional[str]): A YouTube URL, embedded below the text.
    """
    title: Optional[props.Translatable] = None
    text: Optional[props.Translatable] = None
    video_url: Optional[str] = None

    def toDict(self):
        dict = {}
        if self.title:
            dict["title"] = self.title.toDict()
        if self.text:
            dict["text"] = self.text.toDict()
        if self.video_url:
            dict["videoUrl"] = self.video_url
        return dict


@dataclass
class PropsUIPromptUploadHelp:
    """
    Foldable help on the file-selection page: where to find the downloaded file on a phone,
    and to keep the page open while the file is processed. Shown under the file prompt.

    Both fields are optional: an unset title or text shows the front end's default
    (upload_help.tsx).

    Attributes:
        title (Optional[Translatable]): Label of the button that unfolds the help.
        text (Optional[Translatable]): The help; a blank line starts a new paragraph.
    """
    title: Optional[props.Translatable] = None
    text: Optional[props.Translatable] = None

    def toDict(self):
        dict: dict[str, Any] = {"__type__": "PropsUIPromptUploadHelp"}
        if self.title:
            dict["title"] = self.title.toDict()
        if self.text:
            dict["text"] = self.text.toDict()
        return dict


#: Views a table's donated rows can be presented in (ADR-0050). Keep in step with
#: ``TABLE_VIEW_NAMES`` in
#: packages/data-collector/src/components/consent_form_viz/views/view_names.ts
#: (test_table_views_match_typescript.py pins the two lists together).
#: ``timeline`` goes by the table's first declared date column (``date_columns``);
#: ``cards`` shows the rows as the phone's cards at every width, for tables with many columns.
TABLE_VIEWS: tuple[str, ...] = ("table", "timeline", "cards", "chatgpt_explorer")

#: The view used when a table configures none.
DEFAULT_TABLE_VIEW = "table"


#: Layouts the consent page can be shown in. Keep in step with
#: ``CONSENT_LAYOUT_NAMES`` in
#: packages/data-collector/src/components/consent_form_viz/layouts/layout_names.ts
#: (test_consent_layouts_match_typescript.py pins the two lists together).
CONSENT_LAYOUTS: tuple[str, ...] = ("single_page", "compact", "paged")

#: The layout used when a platform configures none.
DEFAULT_CONSENT_LAYOUT = "single_page"


@dataclass
class ConsentLayout:
    """
    How the consent page presents its tables (ADR-0047). Only the presentation
    differs: every layout shows and donates the same tables.

    Attributes:
        default (str): Layout name from ``CONSENT_LAYOUTS``.
        small_screen (Optional[str]): Layout for a frame narrower than 640 px;
            None uses ``default`` there too.
    """
    default: str = DEFAULT_CONSENT_LAYOUT
    small_screen: Optional[str] = None

    def toDict(self):
        dict = {"default": self.default}
        if self.small_screen:
            dict["smallScreen"] = self.small_screen
        return dict


@dataclass
class PropsUIPromptConsentFormViz:
    """
    Tables to be shown to the participant prior to donation.

    Attributes:
        id (str): will be used as part of the filename when the data is stored
        tables (list[PropsUIPromptConsentFormTable]): A list of tables.
        description (Optional[Translatable]): Optional description of the consent form.
        donate_question (Optional[Translatable]): Optional donation question.
        donate_button (Optional[Translatable]): Optional text for the donate button.
        explainer (Optional[ConsentExplainer]): Overrides for the foldable explanation of the donation process.
        layout (Optional[ConsentLayout]): How the tables are presented; None shows the default layout.
    """
    tables: list[PropsUIPromptConsentFormTableViz]
    description: Optional[props.Translatable] = None
    donate_question: Optional[props.Translatable] = None
    donate_button: Optional[props.Translatable] = None
    explainer: Optional[ConsentExplainer] = None
    layout: Optional[ConsentLayout] = None

    def translate_tables(self):
        """
        Translate the tables to a list of dictionaries.

        Returns:
            list: A list of dictionaries representing the tables.
        """
        output = []
        for table in self.tables:
            output.append(table.toDict())
        return output

    def toDict(self):
        """
        Convert the object to a dictionary.

        Returns:
            dict: A dictionary representation of the object.
        """
        dict = {}
        dict["__type__"] = "PropsUIPromptConsentFormViz"
        dict["tables"] = self.translate_tables()
        dict["description"] = self.description and self.description.toDict()
        dict["donateQuestion"] = self.donate_question and self.donate_question.toDict()
        dict["donateButton"] = self.donate_button and self.donate_button.toDict()
        if self.explainer:
            dict["explainer"] = self.explainer.toDict()
        if self.layout:
            dict["layout"] = self.layout.toDict()
        return dict


@dataclass
class PropsUIPromptFileInputMultiple:
    """
    Prompt the user to submit multiple files.

    Attributes:
        description (Translatable): Text with an explanation.
        extensions (str): Accepted mime types, example: "application/zip, text/plain".
        example (Optional[Translatable]): Optional example placeholder text (e.g. sample
            filenames) shown in the file list before any file is selected. When absent,
            the component falls back to its own built-in per-locale placeholder copy.
    """
    description: props.Translatable
    extensions: str
    example: Optional[props.Translatable] = None

    def toDict(self):
        """
        Convert the object to a dictionary.

        Returns:
            dict: A dictionary representation of the object.
        """
        dict = {}
        dict["__type__"] = "PropsUIPromptFileInputMultiple"
        dict["description"] = self.description.toDict()
        dict["extensions"] = self.extensions
        if self.example is not None:
            dict["example"] = self.example.toDict()
        return dict


@dataclass
class PropsUIQuestionOpen:
    """
    Open-ended question.

    Attributes:
        id (int): Question ID.
        question (Translatable): The question text.
    """
    id: int
    question: props.Translatable

    def toDict(self):
        """
        Convert the object to a dictionary.

        Returns:
            dict: A dictionary representation of the object.
        """
        dict = {}
        dict["__type__"] = "PropsUIQuestionOpen"
        dict["id"] = self.id
        dict["question"] = self.question.toDict()
        return dict


@dataclass
class PropsUIQuestionMultipleChoiceCheckbox:
    """
    Multiple choice question with checkboxes.

    Attributes:
        id (int): Question ID.
        question (Translatable): The question text.
        choices (list[Translatable]): List of choices.
    """
    id: int
    question: props.Translatable
    choices: list[props.Translatable]

    def toDict(self):
        """
        Convert the object to a dictionary.

        Returns:
            dict: A dictionary representation of the object.
        """
        dict = {}
        dict["__type__"] = "PropsUIQuestionMultipleChoiceCheckbox"
        dict["id"] = self.id
        dict["question"] = self.question.toDict()
        dict["choices"] = [c.toDict() for c in self.choices]
        return dict


@dataclass
class PropsUIQuestionMultipleChoice:
    """
    Multiple choice question with radio buttons.

    Attributes:
        id (int): Question ID.
        question (Translatable): The question text.
        choices (list[Translatable]): List of choices.
    """
    id: int
    question: props.Translatable
    choices: list[props.Translatable]

    def toDict(self):
        """
        Convert the object to a dictionary.

        Returns:
            dict: A dictionary representation of the object.
        """
        dict = {}
        dict["__type__"] = "PropsUIQuestionMultipleChoice"
        dict["id"] = self.id
        dict["question"] = self.question.toDict()
        dict["choices"] = [c.toDict() for c in self.choices]
        return dict


@dataclass
class PropsUIPromptQuestionnaire:
    """
    Questionnaire containing multiple questions.

    Attributes:
        description (Translatable): Description of the questionnaire.
        questions (list[PropsUIQuestionMultipleChoice | PropsUIQuestionMultipleChoiceCheckbox | PropsUIQuestionOpen]):
            List of questions in the questionnaire.
    """
    description: props.Translatable
    questions: list[
        PropsUIQuestionMultipleChoice | 
        PropsUIQuestionMultipleChoiceCheckbox | 
        PropsUIQuestionOpen
    ]

    def toDict(self):
        """
        Convert the object to a dictionary.

        Returns:
            dict: A dictionary representation of the object.
        """
        dict = {}
        dict["__type__"] = "PropsUIPromptQuestionnaire"
        dict["description"] = self.description.toDict()
        dict["questions"] = [q.toDict() for q in self.questions]
        return dict


@dataclass
class PropsUIPromptRetry:
    """Retry submitting a file page

    Prompt the user if they want to submit a new file.
    This can be used in case a file could not be processed.

    Attributes:
        text: message to display
        ok: message to display if the user wants to try again
    """

    text: props.Translatable
    ok: props.Translatable

    def toDict(self):
        dict = {}
        dict["__type__"] = "PropsUIPromptRetry"
        dict["text"] = self.text.toDict()
        dict["ok"] = self.ok.toDict()
        return dict


@dataclass
class ExtractionResult:
    """Result of a platform extraction: tables for consent + aggregated error counts.

    The errors Counter contains type-name keys (e.g. Counter({"FileNotFoundInZipError": 3})).
    These counts are safe to forward via the bridge logger. Raw exception messages
    are never included — they stay in local __name__ logger output only.
    """
    tables: list[PropsUIPromptConsentFormTableViz]
    errors: Counter = field(default_factory=Counter)
