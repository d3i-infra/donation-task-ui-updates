# Adding data visualizations

Visualizations appear on the consent form below their corresponding table. They aggregate and display the data dynamically, updating in response to participant actions such as search queries or row deletions.

Good visualizations help participants understand what they are about to donate, supporting informed consent. They can also make the donation process more engaging and informative.

## How to add a visualization

Visualizations are defined in the `Table config::` JSON block inside each extractor function's docstring — the same block that sets the table title, description, and column headers. Add a `"visualizations"` list to that block:

```python
def my_data_to_df(reader: ZipArchiveReader, errors: Counter) -> pd.DataFrame:
    """Extract my data.

    Table config::

        {
          "id": "myplatform_my_data",
          "title": {"en": "My data", "nl": "Mijn data"},
          "description": {"en": "...", "nl": "..."},
          "headers": {
            "channel":   {"en": "Channel",   "nl": "Kanaal"},
            "category":  {"en": "Category",  "nl": "Categorie"},
            "timestamp": {"en": "Timestamp", "nl": "Tijdstip"}
          },
          "visualizations": [
            {
              "title": {"en": "Views per category", "nl": "Weergaven per categorie"},
              "type": "bar",
              "group": {"column": "category", "label": "Category"},
              "values": [{"aggregate": "count", "label": {"en": "Number of views", "nl": "Aantal weergaven"}}]
            }
          ]
        }
    """
    ...
```

When `pnpm generate-config` is run, these blocks are read and written into the platform config file. At runtime, the framework reads the config and renders the visualizations automatically — no additional Python code is needed.

Multiple visualizations can be included in the list. They are displayed in order below the table.

---

## Examples

The following examples use a DataFrame with columns `channel`, `category`, and `timestamp`, where each row represents a single video view.

### Bar chart — categorical variable

```json
{
  "title": {"en": "Views per category", "nl": "Weergaven per categorie"},
  "type": "bar",
  "group": {"column": "category", "label": "Category"},
  "values": [{"aggregate": "count", "label": {"en": "Number of views", "nl": "Aantal weergaven"}}]
}
```

`type` can be `"bar"`, `"line"`, or `"area"` for chart visualizations. `group` sets the column used for the x-axis. `values` is a list — each entry defines one y-value. Here there is one: a row count per group.

Note that `values` is always a list. Adding multiple entries creates grouped bar charts or multi-line charts.

### Area chart — date variable

```json
{
  "title": {"en": "Views over time", "nl": "Weergaven over tijd"},
  "type": "area",
  "group": {"column": "timestamp", "dateFormat": "month", "label": "Month"},
  "values": [{"aggregate": "count", "label": {"en": "Number of views", "nl": "Aantal weergaven"}}]
}
```

When the grouped column contains dates, set `dateFormat` to control the grouping interval. The column should be an ISO date string (`YYYY-MM-DD` or `YYYY-MM-DD HH:MM:SS`).

Supported formats:

- **Fixed interval**: `"year"`, `"quarter"`, `"month"`, `"day"`, `"hour"`
- **Automatic**: `"auto"` — picks an interval based on the min/max date range. Useful when date ranges vary significantly between participants, and avoids accidentally generating very large charts.
- **Cyclic**: `"month_cycle"` (January–December), `"weekday_cycle"` (Monday–Sunday), `"hour_cycle"` (0–23)

### Line chart — second-level aggregation

```json
{
  "title": {"en": "Views per category over time", "nl": "Weergaven per categorie over tijd"},
  "type": "line",
  "group": {"column": "timestamp", "dateFormat": "auto", "label": "Month"},
  "values": [
    {
      "aggregate": "count",
      "label": {"en": "Number of views", "nl": "Aantal weergaven"},
      "group_by": "category"
    }
  ]
}
```

Adding `group_by` to a value entry performs a second-level aggregation. The data is split by the values in that column, and a separate line is drawn for each group. This works on long-format data where the categories are in a column rather than spread across multiple columns.

### Word cloud — text variable

```json
{
  "title": {"en": "Most viewed channels", "nl": "Meest bekeken kanalen"},
  "type": "wordcloud",
  "textColumn": "channel"
}
```

Word clouds take a text column as input and size each term by its frequency. `tokenize` can be set to `true` to split text into individual words; omitting it (or setting it to `false`) treats the full cell value as a single term. See `example.py` for a working instance of this visualization type.

---

## Specification reference

### General arguments

Every visualization requires:

- **`title`**: Translation dictionary — `{"en": "...", "nl": "..."}`.
- **`type`**: `"bar"`, `"line"`, `"area"`, `"wordcloud"`, `"calendar"` or `"tiles"`.
- **`height`** *(optional)*: Chart height in pixels.
- **`help`** *(optional)*: Translation dictionary shown from the help button next to the title. Without it, participants see a default explanation for the visualization type.
- **`interactive`** *(optional, default `true`)*: Whether participants can click the figure to filter the table. See [Filtering through figures](#filtering-through-figures).
- **`display`** *(optional, default `"highlight"`)*: What the figure shows while filters are active: `"highlight"` (all data, the filtered part highlighted) or `"filtered"` (only the filtered rows).

### Filtering through figures

Participants can filter a table by clicking its figures: a bar or point of a chart, or a word in a word cloud. Each click adds the value to a pill next to the table's search field, one pill per figure, such as "Filter from ‘File names’: report". Each value in a pill has its own remove button, and clicking the same value in the figure again removes it too. Keyboard and screen-reader users can make the same choices: each figure has a "Choose from a list" button that appears when it receives keyboard focus, and every cell of a calendar is a button.

- Chips from the same figure widen the selection (rows matching any of them) when the figure shows all data, and narrow it (rows matching all of them) when it shows only the filtered rows: a pick is then made within what the figure shows. There, a pick that refines an earlier one replaces it: picking 2021 and then March 2021 leaves the single filter "March 2021". Chips from different figures, and the search text, always narrow it. The search matches each typed word separately, anywhere in the row.
- The table always shows only the rows that pass every filter. "Delete all N shown" deletes exactly those rows and then clears the search and the chips.
- Filters never change what is donated: only the rows the participant deletes are left out.

Two settings per visualization control this:

```json
{
  "title": {"en": "Most used words", "nl": "Meest gebruikte woorden"},
  "type": "wordcloud",
  "textColumn": "message",
  "interactive": true,
  "display": "highlight"
}
```

- `"interactive": false` turns clicking off for that figure (no chips, no value list). It still follows the filters made elsewhere.
- `"display": "highlight"` keeps all data in view and highlights the filtered part: charts draw the whole data faintly with the filtered part on top, and a word cloud dims the words none of the filtered rows contain. `"display": "filtered"` redraws the figure from the filtered rows only, including its own picks; a date axis set to `"auto"` may then switch to a finer granularity.

The validator rejects a non-boolean `interactive` and an unknown `display`.

### Help texts

Every table and every visualization on the consent page has a help button ("What am I looking at?") next to its title. It opens a short explanation over that table or figure. By default the explanation is generic for the kind of component; set `"help"` to replace it with wording for your platform:

```json
{
  "id": "myplatform_my_data",
  "title": {"en": "My data", "nl": "Mijn data"},
  "description": {"en": "...", "nl": "..."},
  "help": {
    "en": "Each row is one video you watched. ...",
    "nl": "Elke rij is een video die je hebt bekeken. ..."
  },
  "visualizations": [
    {
      "title": {"en": "Views over time", "nl": "Weergaven over tijd"},
      "help": {"en": "...", "nl": "..."},
      "type": "area"
    }
  ]
}
```

The `help` dictionaries are checked like the other texts: `en` is required. A blank line in the text starts a new paragraph.

### Consent page layout

By default the consent page shows every table on one page. A platform can choose another layout with `consent_layout` in its `Platform info::` block:

- `"single_page"` (default): every table on one page, in config order.
- `"compact"`: one table at a time, picked from a menu sorted alphabetically, with previous/next buttons. A note says that sharing covers all tables.
- `"paged"`: one table per step, in config order, followed by a review step that shows per table how many rows will be shared and how many were deleted. Participants go through every table in order (they cannot skip ahead), can go back to any table they have seen, and only see the share buttons on the review step.

Use one name for every screen size, or set a separate layout for small screens (a frame narrower than 640 px, checked when the consent page opens):

```json
"consent_layout": {"default": "single_page", "small_screen": "compact"}
```

Every layout shares the same tables: participants' deletions and the donated data are the same whichever layout they see. In a development build, add `?consent_layout=compact` to the URL to preview a layout.

### Views

A table's rows can be presented in different ways, called views. Whatever the view, it shows every row that will be donated (at least on demand) and exactly the rows the filters leave, and deleting in it deletes rows. Figures under `visualizations` are separate: they give insight and may show only part of the data. A table chooses its view with `view`:

```json
{
  "id": "youtube_watch_history",
  "view": "table"
}
```

There are four views:

- `"table"` (the default, also without `view`): the rows as a table with columns.
- `"timeline"`: the rows by date. Three blocks pick a place in time: Year, Month and Day, the month shown as a calendar. Under them are the rows of the picked day, newest first, as cards that unfold to every field. Clicking the picked day again lists the whole month grouped by day, and the arrows step to the day before or after that has rows. Every year, month and day shows its number of rows in brackets and is greyed out without any; during a search or a figure's filter these are the numbers of matches, so the blocks show where the matches are. The timeline opens on the newest day. Rows whose date is empty or unreadable are under "No date". On a phone the blocks stack, and the years and the months are each one row you swipe sideways.
- `"cards"`: the rows as one list of cards at every width, for a table with many columns, which a table would squeeze or scroll sideways. A folded card shows one column and its date: on a wide screen on one line, the date in a column on the right; on a phone the date under it. Clicking a card shows every other field. It uses the same summary columns as the cards on a phone (see below), and its search, deleting and paging are the table's.
- `"chatgpt_explorer"`: only for ChatGPT's conversations table (`chatgpt.py`), whose columns it reads by name; any other table is shown as the table. It lists the conversations, newest first, beside the open one's messages, as ChatGPT shows them: thoughts, reasoning recaps and replies ChatGPT no longer shows are labelled, and sources, references, maps, products and GPT-6 layouts are shown readably, anything unknown as a chip that opens its data. A search or a figure's filter lists only the conversations with a matching message, each shown whole with the matching messages marked. Deleting a message leaves a placeholder that restores it; deleting a conversation removes its messages, and Undo brings them back. It has its own layout for narrow screens.

The timeline goes by the table's first column declared in `date_columns`, so it needs one:

```json
{
  "id": "youtube_watch_history",
  "view": "timeline",
  "date_columns": {"Date": {"encoding": "iso-8601"}}
}
```

A card's title is the table's first column that is not a date, or the first of `summary_columns`; the time of day comes before it. The validator rejects an unknown view name, and a timeline without `date_columns`; the front end then shows the table.

### Tables on phones

A table shows the same view on every screen, unless its config gives phones (below 640 px wide) a view of their own with `phone_view`, a name from the same list as `view`. Without `view` and `phone_view` a table is a table on a phone too, scrolling sideways when its columns do not fit. For a table with more than two or three columns, the cards usually read better on a phone:

```json
{
  "id": "youtube_watch_history",
  "phone_view": "cards"
}
```

The cards show the rows as a list instead of columns, so nothing needs scrolling sideways. A folded card shows two lines: a title and, under it, a second line. Tapping a card unfolds it to every other field as label and value, and folds the card that was open before. The bin in a card's corner deletes the row.

By default the title is the table's first column that is not a date, and the second line is the first column declared in `date_columns`, or else the next column. Watch history therefore reads as title and date, and search history as query and date. A table config can choose the columns itself:

```json
{
  "id": "youtube_search_history",
  "summary_columns": ["Query", "Timestamp"]
}
```

`summary_columns` takes one or two column names from the table's `headers`; the validator rejects any other.

### Explaining the donation process

Above the tables, the consent page has a foldable "How does it work?" explanation, closed by default. Its default text explains that only the selected data is shared, that participants can remove items, and that nothing leaves their device until they choose to share. A platform can replace the button label and text, and add a YouTube video, with an `explainer` entry in the `Platform info::` block of its module docstring:

```json
"explainer": {
  "title": {"en": "How does it work?", "nl": "Hoe werkt het?"},
  "text": {"en": "...", "nl": "..."},
  "video": "https://www.youtube.com/watch?v=..."
}
```

All three keys are optional. The video is embedded through `youtube-nocookie.com` (no tracking cookies until it plays). It loads only when the participant opens the explanation, and pauses when they fold it. The validator rejects a `video` that is not a YouTube URL. The host page must allow the nested YouTube frame (no `sandbox` or `frame-src` policy that blocks `youtube-nocookie.com`).

### Help with finding the file

Under the file prompt, the file-selection page has a foldable "Can't find your file?" help, closed by default. Its default text says where downloaded files end up on an iPhone or iPad and on Android, that the file is often a zip with the platform's name and a date, and to keep the page open while the file is processed (on a phone, switching apps or locking the screen can stop it). A platform can replace the label and text with an `upload_help` entry in its `Platform info::` block:

```json
"upload_help": {
  "title": {"en": "Can't find your file?", "nl": "Kunt u uw bestand niet vinden?"},
  "text": {"en": "...", "nl": "..."}
}
```

Both keys are optional; the texts are checked like the other UI texts (`en` is required).

### Chart visualization (`"bar"`, `"line"`, `"area"`)

- **`group`**: Object specifying the x-axis column.
  - **`column`**: Column name.
  - **`label`**: Axis label — string or translation dictionary.
  - **`dateFormat`** *(optional)*: Date grouping format (see above).
  - **`levels`** *(optional)*: List of specific values to include on the axis, ensuring absent values still appear (e.g. as zero).
- **`values`**: List of value objects — each defines one y-axis series.
  - **`label`**: Axis label — string or translation dictionary.
  - **`column`** *(optional)*: Column to aggregate. Can be omitted for row counts.
  - **`aggregate`**: Aggregation function (see below).
  - **`addZeroes`** *(optional)*: Boolean. Fill empty groups with zero.
  - **`group_by`** *(optional)*: Column for second-level aggregation, producing one series per unique value.

### Word cloud visualization (`"wordcloud"`)

- **`textColumn`**: Column containing the text to visualize.
- **`tokenize`** *(optional)*: Boolean. Split values into individual tokens.
- **`valueColumn`** *(optional)*: Numeric column whose values determine word size, instead of row frequency.
- **`extract`** *(optional)*: Preprocessing shortcut. Currently supports `"url_domain"` to extract the domain from a URL column.

### Calendar visualization (`"calendar"`)

Shows when the rows in the table happened: how many fall in each month, day or hour. The calendar picks the unit that best fits the span of its data, with no manual switch: a row of twelve months per year when the data spans more than three months (or one cell per year when those rows would not fit the figure's height), a calendar of days for each month when it spans more than three days, and otherwise the 24 hours of each day, as four rows of six (night, morning, afternoon, evening) labelled with their clock times. Clicking a month, day or hour filters the table like any other figure ("Filter from 'When you watched videos': March 2021").

With `"display": "filtered"` a pick narrows the calendar's own data, so it zooms in by itself: a picked year opens as its months, a picked month as its days, a picked day as its hours, and removing the pick zooms back out. Each deeper pick replaces the one it refines, so the filter pill always shows just the current period. With `"display": "highlight"` the calendar keeps showing all data and highlights the selection.

- **`dateColumn`**: The column with the timestamps. It must be declared in the table's `date_columns`, like a date-grouped chart; the validator rejects a calendar on an undeclared column.

```json
{
  "title": {"en": "When you watched videos", "nl": "Wanneer je video's bekeek"},
  "type": "calendar",
  "dateColumn": "Timestamp"
}
```

### Tiles (`"tiles"`)

A row of tiles, each showing one statistic of the table in large type: a title, the value, a line of detail, an icon, and an explanation behind an "i" button. Tiles describe what will be donated: they change when the participant deletes rows, but not with the search or a figure's filter. One to three tiles share a line; more wrap into two or three columns. On a phone two tiles share a line, without their icons. Tapping or clicking a tile, or its "i", turns it over to its explanation, and again back to the statistic.

A statistic is defined by the type of the column it reads, never by platform, so the same statistics work on any table. Declare each column's type in the table's `column_types` (dates go in `date_columns`, which also gives their encoding):

```json
"column_types": {"conversation id": "identifier", "role": "category", "message": "text", "hidden": "boolean", "search_result_groups": "list"}
```

The types are `identifier`, `category`, `text`, `number`, `boolean`, `list` and `date`. This list is provisional: it will follow the column types of the extractor redesign. The validator rejects a statistic on a column whose type it does not read, or on a column without a declared type.

| Statistic | Reads | Gives |
|---|---|---|
| `rows` | (no column) | the number of rows |
| `distinct` | identifier, category | the number of different values |
| `per_value` + `measure` | identifier, category | the rows per value, as its `median`, `mean`, `max` or `min` |
| `most_common` + `output` | identifier, category, date | the most common `value` (default), its `count` or its `share`; a date needs a `dateFormat`: `year`, `month`, `day`, `hour_cycle`, `weekday_cycle` or `month_cycle` |
| `share` + `is` | category | the share of rows with that value (or one of a list of values) |
| `share_true` | boolean | the share of rows that are true |
| `share_nonempty` | list, text | the share of rows that hold something |
| `earliest`, `latest` | date | the first or last date, at `dateFormat` `year`, `month` or `day` (default) |
| `top_word` + `output` | text | the word in the most rows (`value`, default) or in how many rows (`count`); very common words are left out, as in the word cloud |
| `number` + `measure` | number | the `sum`, `median`, `mean`, `max` or `min` |

Each tile takes:

- **`title`**, and optionally **`help`** (the explanation): translation dictionaries.
- **`stats`**: named statistics, each one value. The names are filled into the texts below by name, in braces.
- **`value`** *(optional)*: the large text, as `{"en": "{median} messages"}`. Without it, the first statistic.
- **`detail`** *(optional)*: the line under it, as `{"en": "in {conversations} conversations"}`.
- **`where`** *(optional)*: counts only the rows whose identifier, category or boolean column `is` the given value (or one of a list).
- **`icon`** *(optional)*: a [Lucide](https://lucide.dev/icons) icon by name, as `"message-circle"`.
- **`color`** *(optional)*: `blue`, `orange`, `green`, `purple`, `teal`, `pink`, `yellow`, `coral` or `slate`. Tiles without one take these in order.

Numbers, shares and dates are shown in the participant's language. A statistic without a value (no rows left, or none readable) shows a dash.

```json
{
  "title": {"en": "Your ChatGPT use at a glance", "nl": "Uw ChatGPT-gebruik in één oogopslag"},
  "type": "tiles",
  "tiles": [
    {
      "title": {"en": "Messages you sent", "nl": "Berichten die u stuurde"},
      "help": {"en": "Every message you wrote to ChatGPT.", "nl": "Elk bericht dat u aan ChatGPT schreef."},
      "icon": "send",
      "where": {"column": "role", "is": "user"},
      "stats": {
        "messages": {"statistic": "rows"},
        "conversations": {"statistic": "distinct", "column": "conversation id"}
      },
      "detail": {"en": "in {conversations} conversations", "nl": "in {conversations} gesprekken"}
    }
  ]
}
```

### Aggregation functions

Used in the `aggregate` field of a chart value:

- `"count"` — number of rows in the group.
- `"mean"` — mean of the value column (numeric).
- `"sum"` — sum of the value column (numeric).
- `"count_pct"` — row count as a percentage of total rows.*
- `"pct"` — column sum as a percentage of the total sum.*

*When `group_by` is used, percentages are calculated within the primary group, not across the full dataset.
