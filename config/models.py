from django.conf import settings as django_settings
from django.db import models
from minio_storage.storage import MinioMediaStorage


# Storage for the newer models (and their migrations): MinIO when its credentials are
# present, local disk otherwise, so the app still starts without MinIO configured.
def get_media_storage():
  """Return MinioMediaStorage if fully configured, else FileSystemStorage."""
  try:
    secret = getattr(django_settings, 'MINIO_STORAGE_SECRET_KEY', '')
    access = getattr(django_settings, 'MINIO_STORAGE_ACCESS_KEY', '')
    if secret and access:
      from minio_storage.storage import MinioMediaStorage
      return MinioMediaStorage()
  except Exception as exc:
    # Never fall back silently: files saved to the local disk never reach MinIO.
    import logging
    logging.getLogger(__name__).error("MinIO storage failed to initialise, using local disk: %r", exc)
    print(f"[Storage] MinIO init FAILED, falling back to local disk: {exc!r}", flush=True)
  from django.core.files.storage import FileSystemStorage
  return FileSystemStorage()


#----------- Clubs, Tech Team and Other Bodies
class Body(models.Model):
  name = models.CharField(max_length=100)
  type = models.IntegerField(choices=[(0, 'CLUBS'), (1, 'TECH TEAM'), (2, 'COMMUNITY')])
  short_description = models.CharField(max_length=100)
  description = models.TextField()
  contact_email = models.EmailField()
  instagram = models.URLField(blank=True, null=True)
  facebook = models.URLField(blank=True, null=True)
  github = models.URLField(blank=True, null=True)
  linkedin = models.URLField(blank=True, null=True)
  website = models.URLField(blank=True, null=True)
  logo = models.ImageField(
    upload_to='logos/',
    storage=MinioMediaStorage(),
    blank=True,
    null=True,
    default='logos/default_logo.png'
  )

  def __str__(self):
    return self.name

  def get_logo_url(self):
    if self.logo:
      try:
        return self.logo.url
      except:
        return 'https://avatar.iran.liara.run/public'
    return 'https://avatar.iran.liara.run/public'

class Member(models.Model):
  body = models.ForeignKey('Body', on_delete=models.CASCADE)
  name = models.CharField(max_length=100)
  position = models.CharField(max_length=100)
  priority = models.IntegerField(default=0)
  image = models.ImageField(
    upload_to='members/',
    storage=MinioMediaStorage(),
    blank=True,
    null=True
  )

  def __str__(self):
    return self.name + ' - ' + self.position

  def get_image_url(self):
    if self.image:
      try:
        return self.image.url
      except:
        return 'https://avatar.iran.liara.run/public'
    return 'https://avatar.iran.liara.run/public'
  
#----------- Achievements 
class Achievement (models.Model):
  body = models.ForeignKey('Body', on_delete=models.CASCADE)
  date = models.DateField()
  title = models.CharField(max_length=100)
  description = models.TextField()

  def __str__(self):
    return self.title


#----------- Portals and TechStacks 
class Portal(models.Model):
  name = models.CharField(max_length=100)
  description = models.TextField()
  link = models.URLField()
  banner = models.ImageField(
    upload_to='banners/',
    storage=MinioMediaStorage(),
    blank=True,
    null=True
  )
  techstacks = models.ManyToManyField('TechStack')

  def __str__(self):
    return self.name
  
class TechStack(models.Model):
  name = models.CharField(max_length=100)
  logo = models.ImageField(
    upload_to='techstack/',
    storage=MinioMediaStorage(),
    blank=True,
    null=True
  )

  def get_logo_url(self):
    if self.logo:
      return self.logo.url
    return None

  def __str__(self):
    return self.name
  
# -------- cabinet and contacts
class Cabinet(models.Model):
    name = models.CharField(max_length=100)
    position = models.CharField(max_length=100)
    priority = models.IntegerField(default=0)
    image = models.ImageField(
        upload_to='cabinet/',
        storage=MinioMediaStorage(),
        blank=True,
        null=True
    )
    email = models.EmailField(blank=True, null=True)  
    phone = models.CharField(max_length=15, blank=True, null=True)  
    linkedin = models.URLField(blank=True, null=True) 
    instagram = models.URLField(blank=True, null=True)  
    facebook = models.URLField(blank=True, null=True)  

    def __str__(self):
        return f'{self.name} - {self.position}'

    def get_image_url(self):
        if self.image:
            return self.image.url
        return 'https://avatar.iran.liara.run/public'


#-----------  WorkReports

class WorkReport(models.Model):
  title = models.CharField(max_length=100)
  image = models.ImageField(
    upload_to='workreports/',
    storage=MinioMediaStorage(),
    blank=True,
    null=True
  )
  url = models.URLField()

  def __str__(self):
    return self.title
  

#-----------  Hall of Fame

class InterIIT(models.Model):
  logo = models.ImageField(
    upload_to='interiit/',
    storage=MinioMediaStorage(),
    blank=True,
    null=True
  )
  year = models.IntegerField(null=True)
  title = models.CharField(max_length=100)
  subtitle = models.CharField(max_length=100, blank=True)
  description = models.TextField()
  img = models.ImageField(
    upload_to='interiit/',
    storage=MinioMediaStorage(),
    blank=True,
    null=True
  )
  gold = models.IntegerField(default=0)
  silver = models.IntegerField(default=0)
  bronze = models.IntegerField(default=0)  

  def __str__(self):
    return self.title
  

class ProblemStatements(models.Model):
  interiit = models.ForeignKey('InterIIT', on_delete=models.CASCADE)
  title = models.CharField(max_length=100)
  position = models.IntegerField(default=0)

  def __str__(self):
    return self.title
  

class Gallery(models.Model):
  title = models.CharField(max_length=100)
  image = models.ImageField(
    upload_to='gallery/',
    storage=MinioMediaStorage(),
    blank=True,
    null=True
  )

  def __str__(self):
    return self.title

#----------- Events calendar, Team page and Competition teams
class Event(models.Model):
  """A dated entry on the events calendar (workshops, sessions, competitions...)."""
  name = models.CharField(max_length=200)
  start_date = models.DateField()
  end_date = models.DateField(blank=True, null=True, help_text="Leave empty for single-day events")
  date_label = models.CharField(max_length=100, blank=True, help_text="Date as originally announced, e.g. '4,5 & 6th September'")
  is_approximate = models.BooleanField(default=False, help_text="Exact dates not fixed yet (e.g. 'December')")
  venue = models.CharField(max_length=150, blank=True)
  time = models.CharField(max_length=100, blank=True)
  clubs = models.JSONField(default=list, blank=True, help_text="List of organising club names")

  class Meta:
    ordering = ['start_date', 'name']

  def __str__(self):
    return f"{self.name} ({self.start_date})"


class TeamMember(models.Model):
  """Club/team managers and nominees shown on the Team page."""
  name = models.CharField(max_length=100)
  post = models.CharField(max_length=150)
  email = models.EmailField(blank=True)
  linkedin = models.URLField(max_length=300, blank=True)
  instagram = models.URLField(max_length=300, blank=True)
  image = models.ImageField(
    upload_to='team/',
    storage=get_media_storage,
    blank=True,
    null=True,
    help_text="Leave empty to show the placeholder avatar"
  )
  priority = models.IntegerField(default=0, help_text="Lower numbers appear first")

  class Meta:
    ordering = ['priority', 'name']

  def __str__(self):
    return f'{self.name} - {self.post}'


class CompetitionTeam(models.Model):
  """A year-round squad that competes at national / international level.

  Competition teams are launched under ITC and recruit through an existing club
  (e.g. the IITB Quant Team recruits through the Quant Club). They are shown
  separately from the long-standing tech teams.
  """
  name = models.CharField(max_length=100, unique=True)
  focus = models.CharField(
    max_length=150,
    help_text="One line on what the team competes in, e.g. 'Quantitative finance and trading competitions'"
  )
  description = models.TextField(blank=True, help_text="Optional longer introduction")
  recruiting_club = models.ForeignKey(
    'Body',
    on_delete=models.SET_NULL,
    null=True,
    blank=True,
    related_name='competition_teams',
    limit_choices_to={'type': 0},
    help_text="The club that runs recruitment for this team"
  )
  logo = models.ImageField(
    upload_to='competition_teams/',
    storage=get_media_storage,
    blank=True,
    null=True,
    help_text="Leave empty to show the recruiting club's logo"
  )
  website = models.URLField(blank=True, null=True)
  apply_link = models.URLField(blank=True, null=True, help_text="Recruitment / registration form")
  priority = models.IntegerField(default=0, help_text="Lower numbers appear first")

  class Meta:
    ordering = ['priority', 'name']

  def __str__(self):
    return self.name

  def get_logo_url(self):
    """The team's own logo, else its recruiting club's, else an empty string."""
    for source in (self.logo, getattr(self.recruiting_club, 'logo', None)):
      if source:
        try:
          return source.url
        except Exception:
          continue
    return ''
