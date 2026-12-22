from django.shortcuts import render, get_object_or_404
import calendar
import datetime
from collections import defaultdict

from .models import Body, Member, Achievement, Portal, TechStack, Cabinet, WorkReport, InterIIT, ProblemStatements, Gallery, Event, TeamMember, CompetitionTeam

def home(request):
    workreports = WorkReport.objects.all().order_by('-id')
    gallery = Gallery.objects.all()
    
    # Get all bodies with logos
    clubs = Body.objects.filter(type=0, logo__isnull=False)
    techteams = Body.objects.filter(type=1, logo__isnull=False)
    communities = Body.objects.filter(type=2, logo__isnull=False)
    
    # Get recent achievements (last 6)
    recent_achievements = Achievement.objects.all().order_by('-date', '-id')[:6]
    
    # Get latest Inter IIT results
    latest_interiit = InterIIT.objects.all().order_by('-year').first()
    if latest_interiit:
        latest_problemstatements = ProblemStatements.objects.filter(interiit=latest_interiit)
    else:
        latest_problemstatements = None
    
    competition_teams = CompetitionTeam.objects.select_related('recruiting_club')

    clubs_with_logo = list(clubs)
    techteams_with_logo = list(techteams)
    context = {
        'club_stack': clubs_with_logo[:7],
        'club_extra': max(0, len(clubs_with_logo) - 7),
        'techteam_stack': techteams_with_logo[:7],
        'techteam_extra': max(0, len(techteams_with_logo) - 7),
        'workreports': workreports,
        'competition_teams': competition_teams,
        'gallery': gallery,
        'clubs': clubs,
        'techteams': techteams,
        'communities': communities,
        'recent_achievements': recent_achievements,
        'latest_interiit': latest_interiit,
        'latest_problemstatements': latest_problemstatements,
    }
    return render(request, 'home.html', context)

def clubs_list(request):
    clubs = Body.objects.filter(type=0).order_by('name')
    return render(request, 'body_list.html', {
        'bodies': clubs, 
        'type': 'CLUBS',
        'seo_title': 'IITB Tech Clubs | Innovative Student Organizations',
        'seo_description': 'Discover the diverse and dynamic tech clubs at IIT Bombay. From coding to robotics, explore student-led technical communities.',
        'seo_keywords': 'IITB Clubs, Tech Clubs, Student Organizations, IIT Bombay Clubs'
    })

def techteam_list(request):
    techteam = Body.objects.filter(type=1).order_by('name')
    return render(request, 'body_list.html', {
        'bodies': techteam, 
        'type': 'TECH TEAMS',
        'competition_teams': CompetitionTeam.objects.select_related('recruiting_club'),
        'seo_title': 'IITB Tech Teams | Cutting-Edge Technical Innovation',
        'seo_description': 'Explore the innovative tech teams at IIT Bombay driving technological advancements and solving real-world challenges.',
        'seo_keywords': 'IITB Tech Teams, Technical Innovation, Student Projects'
    })

def otherbodies_list(request):
    otherbodies = Body.objects.filter(type=2).order_by('name')
    return render(request, 'body_list.html', {'bodies': otherbodies , 'type': 'COMMUNITIES'})

def body_detail(request, name):
    body = get_object_or_404(Body, name=name)
    members = Member.objects.filter(body=body)
    return render(request, 'body_detail.html', {'body': body, 'members': members})

def portal_list(request):
    portals = Portal.objects.all().order_by('name')
    return render(request, 'portal_list.html', {
        'portals': portals,
        'seo_title': 'IITB Tech Portals | Digital Platforms by Tech Council',
        'seo_description': 'Discover the digital platforms and web applications developed by IIT Bombay Tech Council students.',
        'seo_keywords': 'IITB Portals, Student Web Applications, Tech Projects'
    })

def achievement_list(request):
    bodylist = Body.objects.all()
    selected_body = request.GET.get('body', '')
    
    if selected_body:
        achievements = Achievement.objects.filter(body__name=selected_body)
    else:
        achievements = Achievement.objects.all()
    
    achievements_by_year = defaultdict(list)
    for achievement in achievements.order_by('-date', '-id'):
        achievements_by_year[achievement.date.year].append(achievement)
    
    sorted_achievements = dict(sorted(achievements_by_year.items(), reverse=True))
    
    context = {
        'achievements_by_year': sorted_achievements,
        'bodylist': bodylist,
        'selected_body': selected_body,
    }
    return render(request, 'achievements.html', context)

def achievement_detail(request, name):
    body = get_object_or_404(Body, name = name)    
    achievements = Achievement.objects.filter(body=body)

    bodylist = Achievement.objects.all()
    return render(request, 'achievement_list.html', {'achievements': achievements, 'bodylist': bodylist})

def halloffame(request):
    interiit_list = InterIIT.objects.all().order_by('year').reverse()
    problemstatements = ProblemStatements.objects.all()
    data = []
    for i in interiit_list:
        data.append({
            'interiit': i,
            'problemstatements': problemstatements.filter(interiit=i)
        } )

    return render(request, 'halloffame.html', {'data': data})

def contact(request):
    # Lower priority number first; name breaks ties so the order is stable.
    cabinet = Cabinet.objects.all().order_by('priority', 'name', 'id')
    return render(request, 'contact.html', {'cabinet': cabinet})


# ---------------------------------------------------------------------------
# Team page
# ---------------------------------------------------------------------------
def team(request):
    members = TeamMember.objects.all()
    return render(request, 'team.html', {
        'members': members,
        'seo_title': 'Team | Managers and Nominees of the IITB Tech Council',
        'seo_description': 'Meet the managers and nominees running the clubs and technical teams at IIT Bombay.',
    })


# ---------------------------------------------------------------------------
# Events calendar
# ---------------------------------------------------------------------------
# Ten clearly different hues (no purples); clubs 11-20 reuse them as hollow rings,
# so every club stays distinguishable. Same palette as the 3D website. Colours are
# applied as inline styles, so they never depend on the CSS build picking up a class.
EVENT_DOT_COLORS = [
    '#ef4444', '#fb923c', '#fde047', '#a3e635', '#10b981',
    '#67e8f9', '#3b82f6', '#ec4899', '#f5f5f4', '#b45309',
]
NO_CLUB_DOT = 'background-color: #94a3b8'
LONG_EVENT_DAYS = 7  # events at least this long are listed separately, not on every cell


def _dot_class(index):
    """Inline style for a club's dot: solid for clubs 1-10, a hollow ring for 11-20, and so on."""
    color = EVENT_DOT_COLORS[index % len(EVENT_DOT_COLORS)]
    if (index // len(EVENT_DOT_COLORS)) % 2 == 0:
        return f'background-color: {color}'
    return f'border: 2px solid {color}'


def _parse_month(value):
    try:
        parsed = datetime.datetime.strptime(value, '%Y-%m')
        return parsed.year, parsed.month
    except (TypeError, ValueError):
        return None


def _shift_month(year, month, delta):
    index = year * 12 + (month - 1) + delta
    return index // 12, index % 12 + 1


def events(request):
    all_events = list(Event.objects.all())
    club_names = sorted({club for e in all_events for club in (e.clubs or [])})
    club_dots = {name: _dot_class(i) for i, name in enumerate(club_names)}

    selected_club = request.GET.get('club', '')
    if selected_club not in club_dots:
        selected_club = ''
    shown = [e for e in all_events if not selected_club or selected_club in (e.clubs or [])]

    today = datetime.date.today()
    chosen = _parse_month(request.GET.get('month'))
    if chosen is None:
        # Open on this month, or the nearest month that has events.
        chosen = (today.year, today.month)
        if all_events:
            first = min(e.start_date for e in all_events)
            last = max((e.end_date or e.start_date) for e in all_events)
            chosen = min(max(chosen, (first.year, first.month)), (last.year, last.month))
    year, month = chosen
    first_day = datetime.date(year, month, 1)
    last_day = datetime.date(year, month, calendar.monthrange(year, month)[1])

    def chips(event):
        names = event.clubs or []
        return [{'name': n, 'dot': club_dots.get(n, NO_CLUB_DOT)} for n in names]

    by_day = defaultdict(list)
    ongoing = []
    for e in shown:
        start, end = e.start_date, e.end_date or e.start_date
        if end < first_day or start > last_day:
            continue
        item = {'event': e, 'clubs': chips(e)}
        if (end - start).days >= LONG_EVENT_DAYS:
            ongoing.append(item)
            continue
        day = max(start, first_day)
        while day <= min(end, last_day):
            by_day[day].append(item)
            day += datetime.timedelta(days=1)

    weeks = []
    for week in calendar.Calendar(firstweekday=6).monthdatescalendar(year, month):
        row = []
        for day in week:
            in_month = day.month == month
            items = by_day.get(day, []) if in_month else []
            dots = [(i['clubs'][0]['dot'] if i['clubs'] else NO_CLUB_DOT) for i in items[:4]]
            row.append({
                'date': day, 'in_month': in_month, 'is_today': day == today,
                'count': len(items), 'dots': dots, 'extra': max(0, len(items) - 4),
            })
        weeks.append(row)

    agenda = [{'date': day, 'items': by_day[day]} for day in sorted(by_day)]
    prev_year, prev_month = _shift_month(year, month, -1)
    next_year, next_month = _shift_month(year, month, 1)

    return render(request, 'events.html', {
        'weeks': weeks,
        'weekdays': ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        'agenda': agenda,
        'ongoing': ongoing,
        'month_label': first_day.strftime('%B %Y'),
        'event_count': len({i['event'].pk for items in by_day.values() for i in items}) + len(ongoing),
        'prev_month': f'{prev_year}-{prev_month:02d}',
        'next_month': f'{next_year}-{next_month:02d}',
        'month_param': f'{year}-{month:02d}',
        'clubs': [{'name': n, 'dot': club_dots[n]} for n in club_names],
        'selected_club': selected_club,
        'seo_title': 'Events | IITB Tech Council Calendar',
        'seo_description': 'Workshops, sessions, competitions and more from every club at IIT Bombay, in one calendar.',
    })
