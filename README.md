# Mike Ike's Apple Music Listening Insights

This project analyzes your Apple Music listening data and generates visualizations for artist plays, skips, listening time, and more.

## 📊 Sample Charts

### Which artists do I love, and which do I just skip?
Every artist with 15+ plays, sorted into four groups by how often I play them and how often I skip them. Click the chart to zoom in.

![Play count vs skip rate by artist, split into four groups](charts/plays_vs_skip_rate.png)

### Which artists do I hear together the most?
![Top 20 artist pairs by plays together](charts/top_artist_pairs.png)

### Which songs can't I get through?
![10 most skipped songs](charts/most_skipped_songs.png)

## 🔍 What It Shows

- **Genres:** listening time by genre, with a diversity score from 0 to 1
- **Artists:** top artists (including features), plays vs skip rate, listening concentration, and top artist pairs
- **Albums:** average plays per track
- **Songs:** most skipped, forgotten favorites, plays per month since added, and favorited vs not favorited
- **Decades:** listening time by release decade

## 📥 How to Use

1. **Export Your Library**
   - Open **Apple Music** (or iTunes).
   - From the menu, go to:  
     `File` → `Library` → `Export Library...`
   - Save the exported file as `Library.xml`.

2. **Insert the XML**
   - Place your exported file inside the `data/` directory of this project:
     ```
     /data/Library.xml
     ```

3. **Install Requirements**
   ```bash
   pip install -r build/requirements.txt
   ```

4. **Run the Notebook**
   - Open `src/library.ipynb` and run all cells.
   - Charts are saved as PNGs in the `charts/` folder.
   - Dates use US Central time. To change that, edit `LOCAL_TZ` in the first code cell.

## 🔒 Privacy

Your library export, CSVs, and charts are ignored by Git, except for the sample charts above. The notebook also stores its charts and tables, so clear all outputs before committing it if you want to keep them private.