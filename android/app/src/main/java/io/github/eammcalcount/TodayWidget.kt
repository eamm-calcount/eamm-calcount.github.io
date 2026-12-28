package io.github.eammcalcount

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import org.json.JSONObject
import java.time.LocalDate

// Widget "hoy": kcal, proteínas, carbos y grasas consumidos / objetivo.
// La web guarda los totales con CalCountAndroid.setToday(json) (MainActivity) en SharedPreferences.
// Formato: {"d":"2026-12-28","kcal":[consumido,objetivo],"p":[..],"c":[..],"f":[..]}
class TodayWidget : AppWidgetProvider() {
    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        for (id in ids) mgr.updateAppWidget(id, views(ctx))
    }

    companion object {
        const val PREFS = "calcount"
        const val KEY = "today"
        private val ROWS = listOf(
            Triple("kcal", R.id.val_kcal, R.id.bar_kcal),
            Triple("p", R.id.val_p, R.id.bar_p),
            Triple("c", R.id.val_c, R.id.bar_c),
            Triple("f", R.id.val_f, R.id.bar_f),
        )

        fun refresh(ctx: Context) {
            val mgr = AppWidgetManager.getInstance(ctx)
            val ids = mgr.getAppWidgetIds(ComponentName(ctx, TodayWidget::class.java))
            if (ids.isNotEmpty()) mgr.updateAppWidget(ids, views(ctx))
        }

        private fun views(ctx: Context): RemoteViews {
            val v = RemoteViews(ctx.packageName, R.layout.widget_today)
            val raw = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null)
            val o = try { raw?.let { JSONObject(it) } } catch (e: Exception) { null }
            // Si los datos son de otro día, lo consumido vuelve a 0 (los objetivos se mantienen).
            // shortcut: el cambio de día se ve en la siguiente actualización (máx. 30 min) o al abrir la app; usar AlarmManager a medianoche si molesta.
            val isToday = o?.optString("d") == LocalDate.now().toString()
            for ((k, valId, barId) in ROWS) {
                val a = o?.optJSONArray(k)
                val goal = a?.optDouble(1, 0.0) ?: 0.0
                val eaten = if (isToday) a?.optDouble(0, 0.0) ?: 0.0 else 0.0
                val unit = if (k == "kcal") "" else " g"
                val g = if (goal > 0) Math.round(goal).toString() else "–"
                v.setTextViewText(valId, "${Math.round(eaten)}/$g$unit")
                v.setProgressBar(barId, 1000, if (goal > 0) (eaten / goal * 1000).toInt().coerceIn(0, 1000) else 0, false)
            }
            val open = PendingIntent.getActivity(
                ctx, 0, Intent(ctx, MainActivity::class.java),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            )
            v.setOnClickPendingIntent(R.id.root, open)
            return v
        }
    }
}
