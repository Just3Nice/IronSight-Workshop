// Compile the actual Workshop shaders in an offscreen OpenGL ES 2 context.
#include <stdlib.h>
#include <stdio.h>
#include <assert.h>
#include <string.h>
typedef unsigned int U;
typedef void *P;
typedef unsigned char B;
extern P eglGetDisplay(P),eglCreateContext(P,P,P,int*),eglCreatePbufferSurface(P,P,int*);
extern U eglInitialize(P,int*,int*),eglBindAPI(U),eglChooseConfig(P,int*,P*,int,int*),eglMakeCurrent(P,P,P,P);
extern U glCreateShader(U),glCreateProgram(void),glGetError(void);
extern const char *glGetString(U);
extern int glGetUniformLocation(U,const char*);
extern void glShaderSource(U,int,const char**,int*),glCompileShader(U),glGetShaderiv(U,U,int*),glGetShaderInfoLog(U,int,int*,char*),glAttachShader(U,U),glBindAttribLocation(U,U,const char*),glLinkProgram(U),glGetProgramiv(U,U,int*),glGetProgramInfoLog(U,int,int*,char*),glUseProgram(U),glVertexAttrib4f(U,float,float,float,float),glVertexAttrib1f(U,float),glUniformMatrix4fv(int,int,B,const float*),glUniform1f(int,float),glUniform2f(int,float,float),glGenTextures(int,U*),glBindTexture(U,U),glTexImage2D(U,int,int,int,int,int,U,U,const void*),glTexParameteri(U,U,int),glClearColor(float,float,float,float),glClear(U),glEnable(U),glBlendFunc(U,U),glDrawArrays(U,int,int),glReadPixels(int,int,int,int,U,U,void*),glViewport(int,int,int,int);
#define T 0x0DE1
#define RGBA 0x1908
#define BYTE 0x1401
#define N 192
static U program;
static B pixels[N][N][4];
static void stage(U kind,const char *path){
 FILE*f=fopen(path,"rb");assert(f);
 char s[16384]={0};const char *src=s;assert(fread(s,1,sizeof(s)-1,f));fclose(f);
 U sh=glCreateShader(kind);glShaderSource(sh,1,&src,NULL);glCompileShader(sh);int ok;
 glGetShaderiv(sh,0x8B81,&ok);if(!ok){glGetShaderInfoLog(sh,sizeof(s),NULL,s);puts(s);exit(2);}
 glAttachShader(program,sh);
}
#define uni(name) glGetUniformLocation(program,name)
static void upload(int w,int h,B*d){
 glTexImage2D(T,0,RGBA,w,h,0,RGBA,BYTE,d);
 glUniform2f(uni("texel"),1.f/w,1.f/h);assert(!glGetError());
}
static void draw(int add,float roll,float tint,int n,float bg){
 glVertexAttrib1f(2,roll);glVertexAttrib4f(1,tint,tint,tint,1);
 glUniform1f(uni("light"),add);glBlendFunc(1,add?1:0x303);
 glClearColor(bg,bg,bg,bg>0?1:0);glClear(0x4000);
 for(int i=0;i<n;i++)glDrawArrays(0,0,1);
 glReadPixels(0,0,N,N,RGBA,BYTE,pixels);assert(!glGetError());
}
int main(int argc,char**argv){
 assert(argc==4);setenv("EGL_PLATFORM","surfaceless",1);
 P d=eglGetDisplay(NULL);assert(eglInitialize(d,NULL,NULL));assert(eglBindAPI(0x30A0));
 int attrs[]={0x3033,1,0x3040,4,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038},n=0;
 P cfg;assert(eglChooseConfig(d,attrs,&cfg,1,&n)&&n);
 int wh[]={0x3057,N,0x3056,N,0x3038},ver[]={0x3098,2,0x3038};
 P p=eglCreatePbufferSurface(d,cfg,wh),c=eglCreateContext(d,cfg,NULL,ver);
 assert(eglMakeCurrent(d,p,p,c));puts(glGetString(0x1F02));
 program=glCreateProgram();stage(0x8B31,argv[1]);stage(0x8B30,argv[2]);
 char *names[]={"aPos","shade","roll","uvBox"};
 for(int i=0;i<4;i++)glBindAttribLocation(program,i,names[i]);
 glLinkProgram(program);int ok;glGetProgramiv(program,0x8B82,&ok);
 if(!ok){char buf[2048];glGetProgramInfoLog(program,2048,NULL,buf);puts(buf);exit(2);}
 glUseProgram(program);glViewport(0,0,N,N);
 glUniformMatrix4fv(uni("view"),1,0,(float[]){1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1});
 glVertexAttrib4f(0,0,0,0,128);glVertexAttrib4f(3,0,0,1,1);
 U tex;glGenTextures(1,&tex);glBindTexture(T,tex);
 glTexParameteri(T,0x2801,0x2601);glTexParameteri(T,0x2800,0x2601);
 glTexParameteri(T,0x2802,0x812F);glTexParameteri(T,0x2803,0x812F);
 glEnable(0x0BE2);
 B data[128*128*4];FILE*f=fopen("softglow.rgba","rb");assert(f&&fread(data,1,sizeof(data),f)==sizeof(data));fclose(f);
 upload(128,128,data);draw(1,0,1,1,0);
 printf("softglow corner A=%u, center R=%u\n",pixels[33][33][3],pixels[96][96][0]);
 assert(pixels[96][96][0]>200);
 if(atoi(argv[3])==98){assert(pixels[33][33][3]==255);return 0;}
 assert(!pixels[33][33][3]);
 for(int i=0;i<36;i++){
  draw(1,i*.1745329252f,1,12,0);
  assert(pixels[96][96][0]>200);
  for(int y=0;y<N;y++)for(int x=0;x<N;x++){
   B *p=pixels[y][x];assert(p[3]==p[0]||p[3]==p[1]||p[3]==p[2]);
   if((x-96)*(x-96)+(y-96)*(y-96)>75*75)assert(!p[3]);
  }
 }
 upload(1,1,(B[]){0,0,0,255});
 for(int k=0;k<4;k++){
  float bg=(float)k/3;draw(1,.47,1,24,bg);
  for(int y=0;y<N;y++)for(int x=0;x<N;x++){
   assert(pixels[y][x][3]==(k?255:0));assert(pixels[y][x][0]==k*85);
  }
 }
 upload(1,1,(B[]){0,0,0,128});draw(0,0,1,1,0);assert(pixels[96][96][3]==128);
 draw(0,0,1,1,1);assert(pixels[96][96][0]==127);
 upload(1,1,(B[]){100,50,0,128});draw(0,0,1,1,0);assert(pixels[96][96][0]==100);
 glUniform1f(uni("cut"),.75f);draw(0,0,1,1,0);assert(!pixels[96][96][3]);glUniform1f(uni("cut"),0);
 upload(2,1,(B[]){0,0,0,255,255,255,255,255});glVertexAttrib4f(3,0,0,.5,1);
 draw(1,.5,1,8,0);
 for(int y=0;y<N;y++)for(int x=0;x<N;x++)assert(!pixels[y][x][3]);
 const char *atlases[]={"sixthsense_animated","animconstellations","smoke2lit"};
 for(int j=0;j<3;j++){
  char path[150];sprintf(path,"%s.info",atlases[j]);FILE*meta=fopen(path,"r");
  int w=0,h=0;assert(meta&&fscanf(meta,"%d%d",&w,&h)==2&&w>0&&h>0&&w<=768&&h<=768);fclose(meta);
  size_t size=4*w*h;B*raw=malloc(size);sprintf(path,"%s.rgba",atlases[j]);
  FILE *image=fopen(path,"rb");assert(image&&fread(raw,1,size,image)==size);fclose(image);upload(w,h,raw);free(raw);
  sprintf(path,"%s.frames",atlases[j]);FILE*frames=fopen(path,"r");assert(frames);
  float l,t,r,b;int count=0,visible=0;
  while(fscanf(frames,"%f%f%f%f",&l,&t,&r,&b)==4){
   glVertexAttrib4f(3,l,t,r,b);draw(j!=2,.17f*count,j==2?0:1,1,0);
   int peak=0;
   for(int y=0;y<N;y++)for(int x=0;x<N;x++){
    B *p=pixels[y][x];
    if(j<2)assert(p[3]==p[0]||p[3]==p[1]||p[3]==p[2]);
    else assert(!(p[0]||p[1]||p[2]));
    if(p[3]>peak)peak=p[3];
   }
   if(peak>16)visible++;
   count++;
  }
  fclose(frames);printf("%s: %d/%d frames above 16/255\n",atlases[j],visible,count);assert(visible>count/2);
 }
 puts("PASS rotation x36, 12 stacked glows, 24 black cards over transparent and 3 opaque backgrounds, smoke, cutout, atlas isolation");
}
